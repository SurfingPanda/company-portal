@extends('mail.layout')

@section('title', $title)
@section('preheader', $body)

@section('content')
    <p style="font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">{{ $kind === 'policy' ? 'Company policy' : 'Company announcement' }}</p>
    <h1 class="h1" style="font-family:Georgia,serif;font-size:26px;color:#0b1437;">{{ $title }}</h1>
    <p>{{ $body }}</p>
    @include('mail.partials.button', ['url' => $url, 'label' => 'View in employee portal'])
@endsection

@section('footer')
    This automatic publication notice is sent to registered employees. Sign in to the portal to view the information available to you.
@endsection
