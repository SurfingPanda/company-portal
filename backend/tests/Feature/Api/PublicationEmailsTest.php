<?php

namespace Tests\Feature\Api;

use App\Enums\UserStatus;
use App\Mail\NotificationMail;
use App\Mail\PublicationMail;
use App\Models\Announcement;
use App\Models\Policy;
use App\Services\PublicationEmails;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class PublicationEmailsTest extends ApiTestCase
{
    private function announcement(array $attributes = []): Announcement
    {
        return Announcement::query()->forceCreate([
            'title' => 'Office update', 'slug' => 'office-'.uniqid(), 'summary' => 'Please review the update.', 'content' => 'Details',
            'category' => 'company-news', 'priority' => 'normal', 'status' => 'published', 'published_at' => now(), 'is_sample' => false,
            ...$attributes,
        ]);
    }

    public function test_all_enabled_users_receive_publication_email_regardless_of_preferences_once(): void
    {
        Mail::fake();
        foreach (['off', 'daily', 'instant'] as $mode) {
            $user = $this->makeUser('employee', ['email' => $mode.'@eljincorp.com']);
            $user->preferences()->create(['email_mode' => $mode, 'notify_announcements' => false, 'notify_hr' => false]);
        }
        $this->makeUser('employee', ['email' => 'pending@eljincorp.com', 'status' => UserStatus::Pending]);
        foreach ([UserStatus::Inactive, UserStatus::Suspended] as $status) {
            $this->makeUser('employee', ['email' => $status->value.'@eljincorp.com', 'status' => $status]);
        }
        $this->makeUser('employee', ['email' => 'sample@eljin.example']);
        $announcement = $this->announcement();
        $emails = app(PublicationEmails::class);
        $emails->capture($announcement);
        $this->assertSame(4, $emails->deliver());
        $emails->discover();
        $emails->deliver();
        Mail::assertSent(PublicationMail::class, 4);
        Mail::assertNotSent(NotificationMail::class);
        $this->assertDatabaseCount('publication_mailings', 1);
        $this->assertDatabaseCount('publication_email_deliveries', 5);
    }

    public function test_drafts_future_expired_and_sample_announcements_are_not_emailed_and_schedules_go_live(): void
    {
        Mail::fake();
        $this->makeUser('employee', ['email' => 'employee@eljincorp.com']);
        $this->announcement(['status' => 'draft']);
        $this->announcement(['expires_at' => now()->subMinute()]);
        $this->announcement(['is_sample' => true]);
        $scheduled = $this->announcement(['published_at' => now()->addHour()]);
        $this->artisan('portal:send-publication-emails')->assertSuccessful();
        Mail::assertNothingSent();
        $this->travel(61)->minutes();
        $this->artisan('portal:send-publication-emails')->assertSuccessful();
        Mail::assertSent(PublicationMail::class, fn ($mail) => $mail->path === '/announcements/'.$scheduled->id);
        Mail::assertSentCount(1);
    }

    public function test_publishing_through_api_captures_and_routine_edits_do_not_resend(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin', ['email' => 'admin@eljincorp.com']));
        $id = $this->postJson('/api/announcements', [
            'title' => 'New announcement', 'summary' => 'Summary', 'content' => 'Details', 'category' => 'company-news', 'priority' => 'normal', 'status' => 'draft',
        ])->assertCreated()->json('data.id');
        $this->assertDatabaseCount('publication_mailings', 0);
        $this->putJson('/api/announcements/'.$id, ['status' => 'published'])->assertOk();
        $this->assertDatabaseCount('publication_mailings', 1);
        app(PublicationEmails::class)->deliver();
        $this->putJson('/api/announcements/'.$id, ['title' => 'Corrected title'])->assertOk();
        app(PublicationEmails::class)->deliver();
        Mail::assertSentCount(1);
    }

    public function test_policy_publication_and_new_version_email_everyone_without_revealing_restricted_information(): void
    {
        Mail::fake();
        $admin = $this->makeUser('admin', ['email' => 'admin@eljincorp.com']);
        $manager = $this->makeUser('manager', ['email' => 'manager@eljincorp.com']);
        $manager->preferences()->create(['email_mode' => 'instant']);
        $this->actingAs($admin);
        $id = $this->postJson('/api/admin/policies', ['title' => 'Restricted manager policy', 'body' => 'Private body', 'status' => 'published', 'audience' => 'managers'])
            ->assertCreated()->json('data.id');
        app(PublicationEmails::class)->deliver();
        Mail::assertSent(PublicationMail::class, fn ($mail) => $mail->hasTo($admin->email) && $mail->title === 'New company policy published' && ! str_contains($mail->render(), 'Restricted manager policy') && $mail->path === '/policies');
        Mail::assertSent(PublicationMail::class, fn ($mail) => $mail->hasTo($manager->email) && $mail->title === 'Restricted manager policy');
        Mail::assertNotSent(NotificationMail::class);
        $this->putJson('/api/admin/policies/'.$id, ['summary' => 'Correction'])->assertOk();
        app(PublicationEmails::class)->deliver();
        Mail::assertSentCount(2);
        $this->postJson('/api/admin/policies/'.$id.'/new-version')->assertOk();
        app(PublicationEmails::class)->deliver();
        Mail::assertSentCount(4);
    }

    public function test_failed_mail_is_retained_and_retried_without_resending_successful_deliveries(): void
    {
        $this->makeUser('employee', ['email' => 'employee@eljincorp.com']);
        $emails = app(PublicationEmails::class);
        $emails->capture($this->announcement());
        Mail::shouldReceive('to')->once()->andThrow(new \RuntimeException('SMTP unavailable'));
        Mail::shouldReceive('getDefaultDriver')->andReturn('array');
        $this->assertSame(0, $emails->deliver());
        $this->assertDatabaseHas('publication_email_deliveries', ['attempts' => 1, 'sent_at' => null]);
        $this->assertSame(0, $emails->deliver());
        Mail::fake();
        $this->travel(2)->minutes();
        $this->assertSame(1, $emails->deliver());
        $emails->deliver();
        Mail::assertSentCount(1);
    }

    public function test_disabling_user_or_archiving_content_before_delivery_prevents_email(): void
    {
        Mail::fake();
        $user = $this->makeUser('employee', ['email' => 'employee@eljincorp.com']);
        $emails = app(PublicationEmails::class);
        $emails->capture($this->announcement());
        $user->forceFill(['status' => 'suspended'])->save();
        $emails->deliver();
        $user->forceFill(['status' => 'active'])->save();
        $announcement = $this->announcement();
        $emails->capture($announcement);
        $announcement->forceFill(['status' => 'archived'])->save();
        $emails->deliver();
        Mail::assertNothingSent();
        $this->assertSame(2, DB::table('publication_email_deliveries')->whereNotNull('skipped_at')->count());
    }

    public function test_failed_transaction_does_not_leave_policy_emails_and_content_is_escaped(): void
    {
        Mail::fake();
        $this->makeUser('employee', ['email' => 'employee@eljincorp.com']);
        DB::beginTransaction();
        $policy = Policy::query()->forceCreate(['title' => 'Policy', 'body' => 'Body', 'status' => 'published', 'published_at' => now(), 'version' => 1, 'audience' => 'all']);
        app(PublicationEmails::class)->capture($policy);
        DB::rollBack();
        $this->assertDatabaseCount('publication_mailings', 0);
        $this->assertDatabaseCount('publication_email_deliveries', 0);
        $html = (new PublicationMail('announcement', '<script>alert(1)</script>', '<b>Summary</b>', '/announcements/1'))->render();
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringContainsString('&lt;b&gt;Summary&lt;/b&gt;', $html);
    }
}
