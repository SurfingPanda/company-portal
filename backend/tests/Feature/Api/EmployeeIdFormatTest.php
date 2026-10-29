<?php

namespace Tests\Feature\Api;

use App\Models\DirectoryEntry;
use Illuminate\Http\UploadedFile;

class EmployeeIdFormatTest extends ApiTestCase
{
    public function test_login_preserves_leading_zeroes(): void
    {
        $user = $this->makeUser('employee', ['employee_id' => '0001']);
        $this->postJson('/api/auth/login', ['identifier' => '0001', 'password' => 'DemoOnly123!'])
            ->assertOk()->assertJsonPath('data.employee_id', '0001');
        $this->assertAuthenticatedAs($user);
    }

    public function test_creation_requires_exactly_four_digits(): void
    {
        $this->actingAs($this->makeUser('admin'));
        foreach (['EMP-0001', '001', '00001', 'ABCD', '00-1', "00\n01"] as $id) {
            $this->postJson('/api/admin/users', ['employee_id' => $id, 'email' => 'new@eljin.example', 'role' => 'employee', 'status' => 'pending'])
                ->assertUnprocessable()->assertJsonValidationErrors('employee_id');
            $this->postJson('/api/admin/hr/employees', ['employee_id' => $id, 'display_name' => 'New Person', 'company_email' => 'new@eljin.example'])
                ->assertUnprocessable()->assertJsonValidationErrors('employee_id');
        }
        $this->postJson('/api/admin/hr/employees', ['employee_id' => '0001', 'display_name' => 'New Person', 'company_email' => 'new@eljin.example'])
            ->assertCreated()->assertJsonPath('data.employee_id', '0001');
        $this->assertDatabaseHas('users', ['employee_id' => '0001']);
    }

    public function test_import_keeps_zeroes_and_rejects_prefixed_ids(): void
    {
        $this->actingAs($this->makeUser('admin'));
        $file = UploadedFile::fake()->createWithContent('employees.csv', "employee_id,display_name,company_email\n0001,Valid Person,valid@eljin.example\nEMP-0002,Invalid Person,invalid@eljin.example\n");
        $this->post('/api/admin/hr/employees/import', ['file' => $file])
            ->assertOk()->assertJsonPath('data.created', 1);
        $this->assertDatabaseHas('directory_entries', ['employee_id' => '0001']);
        $this->assertDatabaseMissing('directory_entries', ['employee_id' => 'EMP-0002']);
    }

    public function test_existing_accounts_are_renumbered_without_losing_links_or_passwords(): void
    {
        $employee = $this->makeUser('employee', ['employee_id' => 'EMP-0001']);
        $other = $this->makeUser('employee', ['employee_id' => 'EMP-001']);
        $test = $this->makeUser('employee', ['employee_id' => 'EMP-TEST1']);
        $entry = DirectoryEntry::query()->forceCreate(['employee_id' => 'EMP-001', 'display_name' => 'Other Person', 'user_id' => $other->id, 'source' => 'manual', 'verification' => 'unverified']);
        $migration = require database_path('migrations/2026_10_29_000001_normalize_employee_ids.php');
        $migration->up();

        $this->assertSame('0001', $employee->fresh()->employee_id);
        $this->assertSame('0002', $other->fresh()->employee_id);
        $this->assertSame('0003', $test->fresh()->employee_id);
        $this->assertSame($other->fresh()->employee_id, $entry->fresh()->employee_id);
        $this->assertSame($other->id, $entry->fresh()->user_id);
        $this->assertSame($employee->password, $employee->fresh()->password);
        $migration->up();
        $this->assertSame('0002', $other->fresh()->employee_id);
    }
}
