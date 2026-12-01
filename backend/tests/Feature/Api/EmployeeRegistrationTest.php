<?php

namespace Tests\Feature\Api;

use App\Mail\PasswordLinkMail;
use App\Models\CompanyLocation;
use App\Models\Department;
use App\Models\DirectoryEntry;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

class EmployeeRegistrationTest extends ApiTestCase
{
    private function input(array $overrides = []): array
    {
        return ['employee_id' => '0052', 'email' => 'ana.cruz@eljin.example', 'role' => 'employee', 'status' => 'pending', 'employee' => ['display_name' => 'Ana Cruz', 'job_title' => 'Operations Supervisor', 'is_visible' => false], ...$overrides];
    }

    public function test_registration_creates_and_links_only_business_information_and_sends_activation(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        $department = Department::query()->create(['name' => 'Operations']);
        $location = CompanyLocation::query()->create(['name' => 'Head Office']);
        $input = $this->input();
        $input['employee'] += ['department_id' => $department->id, 'location_id' => $location->id, 'phone' => '+63 2 8000 0101 ext. 204', 'employment_type' => 'regular', 'date_joined' => '2024-05-06'];
        $response = $this->postJson('/api/admin/users/register', $input)->assertCreated()->assertJsonPath('data.display_name', 'Ana Cruz');
        $user = User::where('employee_id', '0052')->firstOrFail();
        $entry = $user->directoryEntry;
        $this->assertSame($response->json('data.id'), $entry->user_id);
        $this->assertSame('Operations Supervisor', $entry->job_title);
        $this->assertSame($department->id, $entry->department_id);
        $this->assertSame($location->id, $entry->location_id);
        $this->assertSame('2024-05-06', $entry->date_joined->toDateString());
        $this->assertFalse($entry->is_visible);
        $this->assertSame(['employee'], $user->roleNames());
        $this->assertArrayNotHasKey('job_title', $user->getAttributes());
        $this->assertStringNotContainsString('password', $response->getContent());
        $this->assertDatabaseHas('audit_logs', ['action' => 'USER_CREATED', 'target_label' => '0052']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'DIRECTORY_ENTRY_CREATED', 'target_label' => '0052']);
        Mail::assertSent(PasswordLinkMail::class, 1);
    }

    public function test_existing_employee_is_linked_without_overwriting_work_information(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        $entry = DirectoryEntry::query()->forceCreate(['employee_id' => '0052', 'display_name' => 'Existing Name', 'company_email' => 'ana.cruz@eljin.example', 'job_title' => 'Directory position', 'employment_status' => 'active', 'is_visible' => true, 'source' => 'manual', 'verification' => 'unverified']);
        $this->postJson('/api/admin/users/register', ['employee_id' => '0052', 'email' => 'ana.cruz@eljin.example', 'role' => 'manager', 'status' => 'pending', 'directory_entry_id' => $entry->id])->assertCreated()->assertJsonPath('data.display_name', 'Existing Name');
        $this->assertDatabaseCount('directory_entries', 1);
        $this->assertSame('Directory position', $entry->fresh()->job_title);
        $this->assertTrue($entry->fresh()->is_visible);
        $this->assertNotNull($entry->fresh()->user_id);
        Mail::assertSent(PasswordLinkMail::class, 1);
    }

    public function test_link_failure_rolls_back_the_account_and_sends_no_mail(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        $entry = DirectoryEntry::query()->forceCreate(['employee_id' => '0053', 'display_name' => 'Other Employee', 'company_email' => 'other@eljin.example', 'source' => 'manual', 'verification' => 'unverified']);
        $this->postJson('/api/admin/users/register', ['employee_id' => '0052', 'email' => 'ana.cruz@eljin.example', 'role' => 'employee', 'status' => 'pending', 'directory_entry_id' => $entry->id])->assertUnprocessable()->assertJsonValidationErrors('employee_id');
        $this->assertDatabaseMissing('users', ['employee_id' => '0052']);
        $this->assertDatabaseMissing('audit_logs', ['action' => 'USER_CREATED', 'target_label' => '0052']);
        $this->assertNull($entry->fresh()->user_id);
        Mail::assertNothingSent();
    }

    public function test_duplicate_directory_email_rolls_back_new_employee_and_account(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        DirectoryEntry::query()->forceCreate(['employee_id' => '0053', 'display_name' => 'Other Employee', 'company_email' => 'ana.cruz@eljin.example', 'source' => 'manual', 'verification' => 'unverified']);
        $this->postJson('/api/admin/users/register', $this->input())->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseMissing('users', ['employee_id' => '0052']);
        $this->assertDatabaseMissing('directory_entries', ['employee_id' => '0052']);
        Mail::assertNothingSent();
    }

    public function test_sensitive_fields_and_invalid_business_choices_are_rejected(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        foreach (['salary', 'bank_account', 'government_id', 'medical_notes', 'home_address'] as $field) {
            $input = $this->input();
            $input['employee'][$field] = 'Must not be stored';
            $this->postJson('/api/admin/users/register', $input)->assertUnprocessable()->assertJsonValidationErrors('employee');
        }
        $input = $this->input();
        $input['employee']['department_id'] = 99999;
        $this->postJson('/api/admin/users/register', $input)->assertUnprocessable()->assertJsonValidationErrors('employee.department_id');
        $this->assertDatabaseMissing('users', ['employee_id' => '0052']);
        Mail::assertNothingSent();
    }

    public function test_inactive_records_and_mismatched_company_emails_cannot_receive_new_accounts(): void
    {
        Mail::fake();
        $this->actingAs($this->makeUser('admin'));
        $entry = DirectoryEntry::query()->forceCreate(['employee_id' => '0052', 'display_name' => 'Existing Employee', 'company_email' => 'ana.cruz@eljin.example', 'employment_status' => 'inactive', 'source' => 'manual', 'verification' => 'unverified']);
        $input = ['employee_id' => '0052', 'email' => 'ana.cruz@eljin.example', 'role' => 'employee', 'status' => 'pending', 'directory_entry_id' => $entry->id];
        $this->postJson('/api/admin/users/register', $input)->assertUnprocessable()->assertJsonValidationErrors('employee_id');
        $entry->update(['employment_status' => 'active']);
        $this->postJson('/api/admin/users/register', [...$input, 'email' => 'different@eljin.example'])->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertDatabaseMissing('users', ['employee_id' => '0052']);
        $this->assertNull($entry->fresh()->user_id);
        Mail::assertNothingSent();
    }

    public function test_employee_registration_options_and_lookup_are_admin_only_and_exclude_private_fields(): void
    {
        $this->getJson('/api/admin/users/registration-options')->assertUnauthorized();
        $this->actingAs($this->makeUser('hr'))->getJson('/api/admin/users/registration-options')->assertForbidden();
        $this->postJson('/api/admin/users/register', $this->input())->assertForbidden();
        $this->actingAs($this->makeUser('admin'));
        $entry = DirectoryEntry::query()->forceCreate(['employee_id' => '0052', 'display_name' => 'Business Name', 'official_name' => 'Private legal name', 'source' => 'manual', 'verification' => 'unverified']);
        $this->getJson('/api/admin/users/registration-options')->assertOk()->assertJsonStructure(['data' => ['departments', 'locations']]);
        $this->getJson('/api/admin/users/employee-record?employee_id=0052')->assertOk()->assertJsonPath('data.id', $entry->id)->assertDontSee('Private legal name');
        $this->getJson('/api/admin/users/employee-record?employee_id=0099')->assertOk()->assertJsonPath('data', null);
    }
}
