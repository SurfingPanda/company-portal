<?php

namespace App\Services;

use App\Enums\ContentStatus;
use App\Enums\UserStatus;
use App\Mail\PublicationMail;
use App\Models\Announcement;
use App\Models\Policy;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** Durable publication outbox. Email preferences apply to optional notifications, not these company notices. */
final class PublicationEmails
{
    public function capture(Announcement|Policy $content): void
    {
        if ($content->status !== ContentStatus::Published || $content->published_at === null || $content->published_at->isFuture()) {
            return;
        }
        if ($content instanceof Announcement && ($content->is_sample || $content->expires_at?->isPast())) {
            return;
        }
        DB::transaction(function () use ($content) {
            $kind = $content instanceof Policy ? 'policy' : 'announcement';
            $key = ['kind' => $kind, 'content_id' => $content->id, 'version' => $kind === 'policy' ? $content->version : 1];
            if (! DB::table('publication_mailings')->insertOrIgnore([...$key, 'created_at' => now()])) {
                return;
            }
            $mailingId = DB::table('publication_mailings')->where($key)->value('id');
            User::query()->whereIn('status', [UserStatus::Active, UserStatus::Pending])->select('id')->chunkById(200, function ($users) use ($mailingId) {
                DB::table('publication_email_deliveries')->insert($users->map(fn ($user) => [
                    'mailing_id' => $mailingId, 'user_id' => $user->id, 'available_at' => now(),
                ])->all());
            });
        });
    }

    /** Also discovers scheduled announcements and recovers a publish interrupted before capture. */
    public function discover(): void
    {
        Announcement::query()->visible()->where('is_sample', false)
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('publication_mailings')->where('kind', 'announcement')->whereColumn('content_id', 'announcements.id')->where('version', 1))
            ->eachById(fn ($item) => $this->capture($item));
        Policy::query()->published()
            ->whereNotExists(fn ($query) => $query->selectRaw('1')->from('publication_mailings')->where('kind', 'policy')->whereColumn('content_id', 'policies.id')->whereColumn('publication_mailings.version', 'policies.version'))
            ->eachById(fn ($item) => $this->capture($item));
    }

    public function deliver(int $limit = 100): int
    {
        $sent = 0;
        $ids = DB::table('publication_email_deliveries')->whereNull('sent_at')->whereNull('skipped_at')->where('available_at', '<=', now())->orderBy('id')->limit($limit)->pluck('id');
        foreach ($ids as $id) {
            // Lock each delivery across SMTP so overlapping command invocations cannot both send it.
            DB::transaction(function () use ($id, &$sent) {
                $row = DB::table('publication_email_deliveries')->where('id', $id)->lockForUpdate()->first();
                if (! $row || $row->sent_at || $row->skipped_at || now()->lt($row->available_at)) {
                    return;
                }
                $mailing = DB::table('publication_mailings')->find($row->mailing_id);
                $user = User::find($row->user_id);
                $content = $mailing->kind === 'policy' ? Policy::find($mailing->content_id) : Announcement::query()->visible()->find($mailing->content_id);
                if (! $user || ! in_array($user->status, [UserStatus::Active, UserStatus::Pending], true) || ! MailGuard::deliverable($user->email) || ! $content || $content->status !== ContentStatus::Published || ($content instanceof Policy && $content->version !== $mailing->version)) {
                    DB::table('publication_email_deliveries')->where('id', $id)->update(['skipped_at' => now()]);

                    return;
                }
                $restricted = $content instanceof Policy && ! $content->requiredUsers()->whereKey($user->id)->exists();
                $title = $restricted ? 'New company policy published' : $content->title;
                $message = $restricted ? 'A new policy has been published. Visit Policies to see the policies that apply to you.'
                    : ($content instanceof Policy ? ($content->version > 1 ? 'A new version of this company policy is available.' : 'A company policy is available.').' Please read it and confirm you have read it.'.($content->due_date ? ' Please read by '.$content->due_date->format('M j, Y').'.' : '') : $content->summary);
                $path = $restricted ? '/policies' : '/'.($mailing->kind === 'policy' ? 'policies' : 'announcements').'/'.$content->id;
                try {
                    Mail::to($user->email)->send(new PublicationMail($mailing->kind, $title, $message, $path));
                    DB::table('publication_email_deliveries')->where('id', $id)->update(['sent_at' => now(), 'attempts' => $row->attempts + 1]);
                    $sent++;
                } catch (\Throwable $e) {
                    DB::table('publication_email_deliveries')->where('id', $id)->update([
                        'attempts' => $row->attempts + 1, 'available_at' => now()->addMinutes(min(60, 2 ** min($row->attempts, 6))),
                    ]);
                    Log::warning('Publication email failed; retry scheduled', ['delivery_id' => $id, 'exception' => $e::class]);
                }
            });
        }

        return $sent;
    }
}
