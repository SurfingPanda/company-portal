<?php

namespace Tests\Feature\Api;

use App\Models\Department;
use App\Models\DirectoryEntry;
use App\Models\LeadershipProfile;
use App\Models\User;

class CompanyDepartmentAccessTest extends ApiTestCase
{
    public function test_hr_department_employee_can_manage_leadership_and_replace_sample_content(): void
    {
        $hr = Department::query()->create(['code' => 'HR', 'name' => 'Human Resources']);
        $user = $this->makeUser('employee');
        $this->link($user, $hr);
        $sample = LeadershipProfile::query()->forceCreate(['name' => 'Executive Name', 'title' => 'Position', 'status' => 'published', 'is_sample' => true]);
        $this->actingAs($user->fresh())->getJson('/api/admin/hr/company/leadership')->assertOk();
        $this->getJson('/api/admin/hr/company/leadership/employees')->assertOk();
        $this->putJson("/api/admin/hr/company/leadership/{$sample->id}", ['name' => 'Approved Leader', 'title' => 'Managing Director', 'biography' => 'Approved professional biography.', 'sort_order' => 2, 'status' => 'published'])
            ->assertOk()->assertJsonPath('data.is_sample', false)->assertJsonPath('data.name', 'Approved Leader');
        $id = $this->postJson('/api/admin/hr/company/leadership', ['name' => 'Another Leader', 'title' => 'Operations Director', 'status' => 'draft'])
            ->assertCreated()->json('data.id');
        $this->actingAs($this->makeUser('employee'));
        $this->getJson('/api/company/leadership')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Approved Leader');
        $this->putJson("/api/admin/hr/company/leadership/{$id}", ['name' => 'Not allowed'])->assertForbidden();
        $this->postJson('/api/admin/hr/company/leadership', ['name' => 'Not allowed', 'title' => 'Not allowed'])->assertForbidden();
    }

    private function link(User $user, Department $department, string $status = 'active'): DirectoryEntry
    {
        return DirectoryEntry::query()->forceCreate(['user_id' => $user->id, 'employee_id' => $user->employee_id, 'display_name' => 'HR colleague', 'department_id' => $department->id, 'employment_status' => $status, 'is_visible' => false, 'source' => 'manual', 'verification' => 'unverified']);
    }

    public function test_hr_department_employee_can_edit_and_publish_without_hr_role(): void
    {
        $department = Department::query()->create(['code' => 'HR', 'name' => 'Human Resources']);
        $user = $this->makeUser('employee');
        $this->link($user, $department);
        $this->actingAs($user->fresh());
        $this->getJson('/api/admin/hr/company')->assertOk();
        $this->putJson('/api/admin/hr/company', ['introduction' => 'Our company introduction', 'mission' => 'Our mission', 'vision' => 'Our vision', 'core_values' => [['title' => 'Integrity', 'description' => 'Work honestly']], 'status' => 'published'])->assertOk();
        $this->getJson('/api/company')->assertOk()->assertJsonPath('data.mission', 'Our mission');
        $this->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.roles', ['employee']);
        $this->assertContains('hr.company.manage', $user->fresh()->permissions());
        $this->assertContains('hr.company.publish', $user->fresh()->permissions());
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/hr/employees')->assertForbidden();
        $this->getJson('/api/admin/hr/departments')->assertForbidden();
        $this->assertDatabaseHas('audit_logs', ['action' => 'COMPANY_OVERVIEW_PUBLISHED', 'actor_user_id' => $user->id]);
    }

    public function test_department_change_removes_automatic_access(): void
    {
        $hr = Department::query()->create(['name' => 'Human Resources']);
        $finance = Department::query()->create(['name' => 'Finance']);
        $user = $this->makeUser('employee');
        $entry = $this->link($user, $hr);
        $this->assertTrue($user->fresh()->hasPermission('hr.company.manage'));
        $entry->update(['department_id' => $finance->id]);
        $this->actingAs($user->fresh())->getJson('/api/admin/hr/company')->assertForbidden();
        $this->putJson('/api/admin/hr/company', ['mission' => 'Not permitted'])->assertForbidden();
    }

    public function test_unlinked_inactive_and_similarly_named_departments_do_not_grant_access(): void
    {
        $user = $this->makeUser('employee');
        $this->assertFalse($user->hasPermission('hr.company.manage'));
        $other = Department::query()->create(['name' => 'HR Support']);
        $entry = $this->link($user, $other);
        $this->assertFalse($user->fresh()->hasPermission('hr.company.manage'));
        $hr = Department::query()->create(['name' => 'Human Resources']);
        $entry->update(['department_id' => $hr->id, 'employment_status' => 'inactive']);
        $this->assertFalse($user->fresh()->hasPermission('hr.company.manage'));
        $entry->update(['employment_status' => 'on_leave']);
        $this->assertTrue($user->fresh()->hasPermission('hr.company.manage'));
        $user->forceFill(['status' => 'suspended'])->save();
        $this->assertFalse($user->fresh()->hasPermission('hr.company.manage'));
    }

    public function test_module_access_screen_explains_department_inheritance(): void
    {
        $hr = Department::query()->create(['name' => 'HR']);
        $employee = $this->makeUser('employee');
        $this->link($employee, $hr);
        $this->actingAs($this->makeUser('admin'))->getJson("/api/admin/users/{$employee->id}/access")
            ->assertOk()->assertJsonPath('data.from_department', ['hr.company.manage', 'hr.company.publish']);
    }
}
