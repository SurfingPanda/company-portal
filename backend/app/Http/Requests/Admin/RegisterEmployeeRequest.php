<?php

namespace App\Http\Requests\Admin;

use App\Enums\EmploymentType;
use Illuminate\Validation\Rule;

/** Account registration plus a limited, non-confidential directory record. */
class RegisterEmployeeRequest extends StoreUserRequest
{
    public function authorize(): bool
    {
        return parent::authorize() && $this->user()->hasPermission('hr.directory.manage');
    }

    public function rules(): array
    {
        $linking = $this->filled('directory_entry_id');

        return parent::rules() + [
            'directory_entry_id' => ['nullable', 'integer', Rule::exists('directory_entries', 'id')],
            'employee' => [Rule::requiredIf(! $linking), Rule::prohibitedIf($linking), 'array:display_name,job_title,department_id,location_id,phone,employment_type,date_joined,is_visible'],
            'employee.display_name' => [Rule::requiredIf(! $linking), 'string', 'max:120'],
            'employee.job_title' => ['nullable', 'string', 'max:120'],
            'employee.department_id' => ['nullable', 'integer', Rule::exists('departments', 'id')],
            'employee.location_id' => ['nullable', 'integer', Rule::exists('company_locations', 'id')],
            'employee.phone' => ['nullable', 'string', 'max:40', 'regex:/^[0-9+()\-\s.ext]{3,40}$/i'],
            'employee.employment_type' => ['nullable', Rule::in(EmploymentType::values())],
            'employee.date_joined' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'employee.is_visible' => ['sometimes', 'boolean', Rule::prohibitedIf(! $this->user()->hasPermission('hr.directory.visibility'))],
        ];
    }
}
