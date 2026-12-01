<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('publication_mailings', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 20);
            $table->unsignedBigInteger('content_id');
            $table->unsignedInteger('version');
            $table->timestamp('created_at');
            $table->unique(['kind', 'content_id', 'version']);
        });
        Schema::create('publication_email_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('mailing_id')->constrained('publication_mailings')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('attempts')->default(0);
            $table->timestamp('available_at')->index();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('skipped_at')->nullable();
            $table->unique(['mailing_id', 'user_id']);
        });

        // Enabling this feature must not email the historical content catalogue.
        foreach (['announcement' => 'announcements', 'policy' => 'policies'] as $kind => $table) {
            DB::table($table)->whereIn('status', ['published', 'archived'])->whereNotNull('published_at')->where('published_at', '<=', now())->orderBy('id')->chunkById(200, function ($rows) use ($kind) {
                foreach ($rows as $row) {
                    DB::table('publication_mailings')->insert([
                        'kind' => $kind, 'content_id' => $row->id,
                        'version' => $kind === 'policy' ? $row->version : 1, 'created_at' => now(),
                    ]);
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('publication_email_deliveries');
        Schema::dropIfExists('publication_mailings');
    }
};
