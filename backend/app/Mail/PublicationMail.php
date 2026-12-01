<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class PublicationMail extends Mailable
{
    public function __construct(
        public readonly string $kind,
        public readonly string $title,
        public readonly string $body,
        public readonly string $path,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Eljin Portal: '.$this->title);
    }

    public function content(): Content
    {
        return new Content(view: 'mail.publication', text: 'mail.text.publication', with: [
            'url' => rtrim((string) config('app.frontend_url'), '/').$this->path,
        ]);
    }
}
