<?php

namespace App\Services;

use App\Models\DirectoryEntry;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/** Keep directory facts on directory_entries, and commit the employee and login together before sending mail. */
class EmployeeRegistration
{
    public function __construct(private readonly UserAdminService $users) {}

    public function register(User $actor, array $data): User
    {
        return $this->users->create($actor, $data, function (User $user) use ($actor, $data) {
            if (! empty($data['directory_entry_id'])) {
                $entry = DirectoryEntry::query()->lockForUpdate()->findOrFail($data['directory_entry_id']);
                if ($entry->employee_id !== $data['employee_id'] || $entry->user_id !== null) {
                    throw ValidationException::withMessages(['employee_id' => ['This employee record cannot be linked to a new account. Check the employee ID and existing login.']]);
                }
                if ($entry->employment_status === 'inactive') {
                    throw ValidationException::withMessages(['employee_id' => ['This employee is inactive. HR must reactivate their employee record before a login can be created.']]);
                }
                if ($entry->company_email && strtolower($entry->company_email) !== strtolower($data['email'])) {
                    throw ValidationException::withMessages(['email' => ['Use the company email on this employee record.']]);
                }
            } else {
                if (DirectoryEntry::query()->where('employee_id', $data['employee_id'])->exists()) {
                    throw ValidationException::withMessages(['employee_id' => ['An employee record already uses this ID. Select the existing record instead of creating another.']]);
                }
                $fields = $data['employee'];
                $entry = new DirectoryEntry;
                $entry->fill(array_intersect_key($fields, array_flip(['display_name', 'job_title', 'department_id', 'location_id', 'phone', 'employment_type', 'date_joined'])));
                $entry->forceFill(['employee_id' => $data['employee_id'], 'employment_status' => 'active', 'is_visible' => (bool) ($fields['is_visible'] ?? false), 'source' => DirectoryEntry::MANUAL, 'verification' => 'unverified', 'is_sample' => false]);
            }
            if (DirectoryEntry::query()->where('company_email', $data['email'])->when($entry->exists, fn ($query) => $query->whereKeyNot($entry->id))->exists()) {
                throw ValidationException::withMessages(['email' => ['Another employee record already uses this company email.']]);
            }
            $created = ! $entry->exists;
            $entry->company_email = strtolower($data['email']);
            $entry->user_id = $user->id;
            $entry->save();
            Audit::record($actor, $created ? 'DIRECTORY_ENTRY_CREATED' : 'EMPLOYEE_LOGIN_LINKED', 'hr', $entry, $entry->employee_id);
            $user->setRelation('directoryEntry', $entry);
        });
    }
}
