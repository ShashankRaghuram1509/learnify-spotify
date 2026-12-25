package com.learnify.course.service;

import com.learnify.common.web.ApiException;
import com.learnify.course.domain.Category;
import com.learnify.course.domain.CategoryRepository;
import com.learnify.course.web.CourseDtos.CategoryRequest;
import com.learnify.course.web.CourseDtos.CategoryResponse;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoryService {

    private final CategoryRepository categories;

    public List<CategoryResponse> list() {
        return categories.findAllByOrderByNameAsc().stream().map(CategoryService::toResponse).toList();
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = request.name().trim();
        if (categories.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        return toResponse(categories.save(new Category(name, request.description())));
    }

    @Transactional
    public CategoryResponse update(UUID id, CategoryRequest request) {
        Category category = categories.findById(id).orElseThrow(() -> ApiException.notFound("Category not found"));
        String name = request.name().trim();
        if (!category.getName().equalsIgnoreCase(name) && categories.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        category.setName(name);
        category.setDescription(request.description());
        return toResponse(category);
    }

    @Transactional
    public void delete(UUID id) {
        categories.deleteById(id);
    }

    private static CategoryResponse toResponse(Category category) {
        return new CategoryResponse(category.getId(), category.getName(), category.getDescription());
    }
}
