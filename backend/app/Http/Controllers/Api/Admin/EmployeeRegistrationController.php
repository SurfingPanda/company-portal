<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Http\Requests\Admin\RegisterEmployeeRequest;
use App\Http\Resources\Admin\AdminUserResource;
use App\Models\CompanyLocation;
use App\Models\Department;
use App\Models\DirectoryEntry;
use App\Services\EmployeeRegistration;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeeRegistrationController extends ApiController
{
    public function options(): JsonResponse
    {
        return response()->json(['data' => ['departments' => Department::query()->orderBy('name')->get(['id', 'name', 'code']), 'locations' => CompanyLocation::query()->orderBy('name')->get(['id', 'name'])]]);
    }

    public function employee(Request $request): JsonResponse
    {
        $data = $request->validate(['employee_id' => ['required', 'string', 'regex:/\A[0-9]{4}\z/']]);
        $entry = DirectoryEntry::query()->with('department', 'location')->where('employee_id', $data['employee_id'])->first();

        return response()->json(['data' => $entry ? [
            'id' => $entry->id, 'employee_id' => $entry->employee_id, 'display_name' => $entry->display_name, 'company_email' => $entry->company_email,
            'job_title' => $entry->job_title, 'department_id' => $entry->department_id, 'department' => $entry->department?->name,
            'location_id' => $entry->location_id, 'location' => $entry->location?->name, 'phone' => $entry->phone,
            'employment_type' => $entry->employment_type, 'employment_status' => $entry->employment_status, 'date_joined' => $entry->date_joined?->toDateString(), 'is_visible' => $entry->is_visible, 'account_id' => $entry->user_id,
        ] : null]);
    }

    public function store(RegisterEmployeeRequest $request, EmployeeRegistration $registration): JsonResponse
    {
        return $this->created(new AdminUserResource($registration->register($request->user(), $request->validated())));
    }
}
