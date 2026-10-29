<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            $rows = [];
            $reserved = [];
            foreach (['users', 'directory_entries'] as $table) {
                foreach (DB::table($table)->select('id', 'employee_id')->get() as $row) {
                    $rows[$row->employee_id][$table] = $row->id;
                    if (preg_match('/\A(?:EMP-)?([0-9]{1,4})\z/', $row->employee_id, $match)) {
                        $reserved[str_pad($match[1], 4, '0', STR_PAD_LEFT)] = true;
                    }
                }
            }
            // Preserve existing four-digit IDs first, then full-length prefixed IDs.
            $priority = fn ($id) => preg_match('/\A[0-9]{4}\z/', (string) $id) ? 0
                : (preg_match('/\A(?:EMP-)?[0-9]{1,4}\z/', (string) $id) ? 1 : 2);
            uksort($rows, fn ($a, $b) => [$priority($a), -strlen((string) $a), (string) $a]
                <=> [$priority($b), -strlen((string) $b), (string) $b]);
            $used = [];
            $updates = [];
            $next = 1;
            foreach ($rows as $old => $tables) {
                $old = (string) $old;
                $new = preg_match('/\A(?:EMP-)?([0-9]{1,4})\z/', $old, $match)
                    ? str_pad($match[1], 4, '0', STR_PAD_LEFT) : null;
                $collision = $new === null;
                foreach ($tables as $table => $id) {
                    $collision = $collision || isset($used[$table][$new]);
                }
                if ($collision) {
                    // Historical duplicate suffixes and nonnumeric test IDs get an unused number.
                    do {
                        if ($next > 9999) {
                            throw new RuntimeException('No four-digit employee IDs remain. No records have been changed.');
                        }
                        $new = str_pad((string) $next++, 4, '0', STR_PAD_LEFT);
                    } while (isset($reserved[$new]));
                    $reserved[$new] = true;
                }
                foreach ($tables as $table => $id) {
                    $used[$table][$new] = true;
                    if ($new !== $old) {
                        $updates[] = [$table, $id, $new];
                    }
                }
            }
            // Keep row IDs, passwords and relationships intact. Planning finishes before any writes.
            foreach ($updates as [$table, $id, $employeeId]) {
                DB::table($table)->where('id', $id)->update(['employee_id' => $employeeId]);
            }
        });
    }

    public function down(): void
    {
        // Data normalization is retained: the original prefix/padding cannot be reconstructed reliably.
    }
};
