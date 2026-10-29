<?php

namespace Tests\Feature\Api;

use App\Models\DocumentCategory;

class DocumentDescriptionTest extends ApiTestCase
{
    public function test_formatted_description_is_preserved_but_search_shows_readable_text(): void
    {
        $category = DocumentCategory::query()->create(['name' => 'Guides', 'slug' => 'guides']);
        $description = json_encode(['format' => 'eljin-rich-text-v1', 'document' => ['type' => 'doc', 'content' => [
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Read these steps', 'marks' => [['type' => 'bold']]]]],
        ]]]);
        $this->actingAs($this->makeUser('admin'));
        $id = $this->postJson('/api/admin/documents', ['title' => 'Unique Formatting Guide', 'description' => $description, 'document_category_id' => $category->id, 'access_level' => 'all', 'status' => 'published'])
            ->assertCreated()->assertJsonPath('data.description', $description)->json('data.id');

        $this->actingAs($this->makeUser('employee'));
        $this->getJson("/api/documents/{$id}")->assertOk()->assertJsonPath('data.description', $description);
        $this->getJson('/api/search?q=Unique%20Formatting&type=documents')->assertOk()->assertJsonPath('data.0.summary', 'Read these steps');
        $this->postJson('/api/admin/documents', ['title' => 'Not allowed', 'document_category_id' => $category->id])->assertForbidden();
    }
}
