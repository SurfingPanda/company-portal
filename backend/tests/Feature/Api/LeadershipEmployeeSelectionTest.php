<?php

namespace Tests\Feature\Api;

use App\Models\Department;
use App\Models\DirectoryEntry;

class LeadershipEmployeeSelectionTest extends ApiTestCase
{
    private function entry(array $attributes = []): DirectoryEntry
    {
        static $number = 6000;

        return DirectoryEntry::query()->forceCreate(['employee_id' => (string) ++$number, 'display_name' => 'Directory Employee', 'job_title' => 'Operations Manager', 'employment_status' => 'active', 'is_visible' => true, 'source' => 'manual', 'verification' => 'unverified', ...$attributes]);
    }

    public function test_picker_is_authorized_searchable_paginated_and_limited_to_directory_business_fields(): void
    {
        $this->entry(['display_name' => 'Ana Cruz', 'official_name' => 'Private legal name', 'phone' => 'Private phone', 'company_email' => 'private@eljin.example']);
        $this->entry(['display_name' => 'Ben Lim', 'employment_status' => 'on_leave']);
        $this->entry(['display_name' => 'Hidden Employee', 'is_visible' => false]);
        $this->entry(['display_name' => 'Former Employee', 'employment_status' => 'inactive']);
        $path = '/api/admin/hr/company/leadership/employees';
        $this->getJson($path)->assertUnauthorized();
        $this->actingAs($this->makeUser('employee'))->getJson($path)->assertForbidden();
        $this->actingAs($this->makeUser('admin'));
        $this->getJson($path.'?per_page=1')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 2)->assertJsonPath('meta.last_page', 2);
        $choice = $this->getJson($path.'?search=Ana%20Cruz')->assertOk()->assertJsonCount(1, 'data')->json('data.0');
        $this->assertEqualsCanonicalizing(['id', 'employee_id', 'display_name', 'job_title', 'department'], array_keys($choice));
        $this->getJson($path.'?search=Former')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($path.'?search=Hidden')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_identity_is_copied_from_the_selected_record_and_cannot_be_spoofed(): void
    {
        $department = Department::query()->create(['name' => 'Operations']);
        $employee = $this->entry(['display_name' => 'Ana Cruz', 'department_id' => $department->id]);
        $this->actingAs($this->makeUser('admin'));
        $id = $this->postJson('/api/admin/hr/company/leadership', ['directory_entry_id' => $employee->id, 'name' => 'Spoofed Name', 'title' => 'Spoofed Title', 'area' => 'Spoofed Department', 'status' => 'draft'])
            ->assertCreated()->assertJsonPath('data.name', 'Ana Cruz')->assertJsonPath('data.title', 'Operations Manager')->assertJsonPath('data.area', 'Operations')->assertJsonPath('data.directory_entry.id', $employee->id)->json('data.id');
        $this->assertDatabaseHas('leadership_profiles', ['id' => $id, 'directory_entry_id' => $employee->id]);
        $employee->update(['job_title' => 'Operations Director']);
        $this->putJson("/api/admin/hr/company/leadership/{$id}", ['biography' => 'Updated biography'])
            ->assertOk()->assertJsonPath('data.title', 'Operations Director')->assertJsonPath('data.biography', 'Updated biography');
        $this->postJson('/api/admin/hr/company/leadership', ['directory_entry_id' => $employee->id])->assertCreated()->assertJsonPath('data.name', 'Ana Cruz');
    }

    public function test_hidden_inactive_and_incomplete_employee_records_cannot_be_selected(): void
    {
        $hidden = $this->entry(['is_visible' => false]);
        $inactive = $this->entry(['employment_status' => 'inactive']);
        $incomplete = $this->entry(['job_title' => null]);
        $this->actingAs($this->makeUser('admin'));
        foreach ([$hidden, $inactive, $incomplete] as $entry) {
            $this->postJson('/api/admin/hr/company/leadership', ['directory_entry_id' => $entry->id])
                ->assertUnprocessable()->assertJsonValidationErrors('directory_entry_id');
        }
        $this->assertDatabaseCount('leadership_profiles', 0);
    }
}
