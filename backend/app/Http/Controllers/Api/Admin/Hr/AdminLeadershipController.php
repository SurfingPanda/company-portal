<?php

namespace App\Http\Controllers\Api\Admin\Hr;

use App\Enums\ContentStatus;
use App\Http\Controllers\Api\Admin\AdminCrudController;
use App\Models\DirectoryEntry;
use App\Models\LeadershipProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Linked profiles copy their name, position and department from the selected directory record when saved.
 * Existing unlinked profiles remain readable. No photo upload exists yet.
 */
class AdminLeadershipController extends AdminCrudController
{
    private function selectableEmployees(): Builder
    {
        return DirectoryEntry::query()->visible()->whereIn('employment_status', ['active', 'on_leave'])->with('department');
    }

    private function employeeChoice(DirectoryEntry $entry): array
    {
        return ['id' => $entry->id, 'employee_id' => $entry->employee_id, 'display_name' => $entry->display_name, 'job_title' => $entry->job_title, 'department' => $entry->department?->name];
    }

    public function employees(Request $request): JsonResponse
    {
        $input = $this->listInput($request);
        $query = $this->selectableEmployees();
        $this->searched($query, $input['search'] ?? null, ['display_name', 'employee_id', 'job_title']);
        $page = $query->orderBy('display_name')->orderBy('id')->paginate($this->perPage($request));

        return response()->json(['data' => $page->getCollection()->map(fn ($entry) => $this->employeeChoice($entry))->values(), 'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()]]);
    }

    protected function model(): string
    {
        return LeadershipProfile::class;
    }

    protected function module(): string
    {
        return 'hr';
    }

    protected function entity(): string
    {
        return 'LEADERSHIP';
    }

    protected function label(Model $model): string
    {
        return $model->name;
    }

    protected function publishPermission(): ?string
    {
        return 'hr.company.publish';
    }

    protected function sorts(): array
    {
        return ['sort_order' => 'sort_order', 'name' => 'name', 'status' => 'status'];
    }

    protected function defaultSort(): string
    {
        return 'sort_order';
    }

    protected function searchColumns(): array
    {
        return ['name', 'title', 'area'];
    }

    protected function filters(): array
    {
        return ['status' => ['sometimes', Rule::enum(ContentStatus::class)]];
    }

    protected function rules(?Model $model): array
    {
        $required = $model === null && ! request()->filled('directory_entry_id') ? 'required' : 'sometimes';

        return [
            'name' => [$required, 'string', 'max:160'],
            'title' => [$required, 'string', 'max:160'],
            'area' => ['sometimes', 'nullable', 'string', 'max:120'],
            'biography' => ['sometimes', 'nullable', 'string', 'max:3000'],
            'directory_entry_id' => ['sometimes', 'nullable', 'integer', Rule::exists('directory_entries', 'id')],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000'],
            'status' => ['sometimes', Rule::enum(ContentStatus::class)],
        ];
    }

    protected function apply(Model $model, array $data, Request $request): void
    {
        /** @var LeadershipProfile $model */
        $model->fill(array_intersect_key($data, array_flip(['name', 'title', 'area', 'biography', 'sort_order'])));
        if (array_key_exists('directory_entry_id', $data)) {
            $model->directory_entry_id = $data['directory_entry_id'];
        }
        if ($model->directory_entry_id !== null) {
            $entry = $this->selectableEmployees()->find($model->directory_entry_id);
            if ($entry === null) {
                throw ValidationException::withMessages(['directory_entry_id' => ['Choose an active employee who is visible in the employee directory.']]);
            }
            if (! is_string($entry->job_title) || trim($entry->job_title) === '') {
                throw ValidationException::withMessages(['directory_entry_id' => ['This employee has no position in the directory. Update their employee record first.']]);
            }
            if (mb_strlen($entry->department?->name ?? '') > 120) {
                throw ValidationException::withMessages(['directory_entry_id' => ['The department name is too long for a leadership profile. Update the department record first.']]);
            }
            $model->name = $entry->display_name;
            $model->title = $entry->job_title;
            $model->area = $entry->department?->name;
        }
        if (array_key_exists('status', $data)) {
            $model->status = $data['status'];
        } elseif (! $model->exists) {
            $model->status = ContentStatus::Draft;
        }
        $model->is_sample = false;
    }

    protected function present(Model $model): array
    {
        /** @var LeadershipProfile $model */
        $entry = $model->directory_entry_id ? $this->selectableEmployees()->find($model->directory_entry_id) : null;

        return ['id' => $model->id, 'name' => $model->name, 'title' => $model->title, 'area' => $model->area, 'biography' => $model->biography, 'directory_entry_id' => $model->directory_entry_id, 'directory_entry' => $entry ? $this->employeeChoice($entry) : null, 'sort_order' => $model->sort_order, 'status' => $model->status->value, 'updated_at' => $model->updated_at?->toIso8601String(), 'is_sample' => $model->is_sample];
    }
}
