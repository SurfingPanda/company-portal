<?php

namespace App\Console\Commands;

use App\Services\PublicationEmails;
use Illuminate\Console\Command;

class SendPublicationEmails extends Command
{
    protected $signature = 'portal:send-publication-emails {--limit=100 : Maximum deliveries per run} {--watch : Keep checking every 30 seconds for local development}';

    protected $description = 'Email new announcements and policies to registered employees; retry failed deliveries';

    public function handle(PublicationEmails $emails): int
    {
        do {
            $emails->discover();
            $sent = $emails->deliver(max(1, min(1000, (int) $this->option('limit'))));
            $this->info("Publication emails sent: {$sent}");
            if ($this->option('watch')) {
                sleep(30);
            }
        } while ($this->option('watch'));

        return self::SUCCESS;
    }
}
