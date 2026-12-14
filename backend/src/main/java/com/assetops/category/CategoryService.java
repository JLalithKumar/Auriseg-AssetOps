package com.assetops.category;

import com.assetops.common.PageData;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class CategoryService {
    private final CategoryRepository repository;

    public CategoryService(CategoryRepository repository) {
        this.repository = repository;
    }

    public PageData<CategoryView> list(String q, Pageable page) {
        return PageData.from(repository.findByNameContainingIgnoreCaseOrderByNameAscIdAsc(q.strip(), page)
                .map(CategoryView::from));
    }

    public CategoryView get(Long id) {
        return CategoryView.from(find(id));
    }

    @Transactional
    public CategoryView create(CategoryInput input) {
        var value = new Category(input.name().strip(), input.description());
        return CategoryView.from(repository.save(value));
    }

    @Transactional
    public CategoryView replace(Long id, CategoryInput input) {
        var value = find(id);
        value.update(input.name().strip(), input.description());
        repository.flush();
        return CategoryView.from(value);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(find(id));
        repository.flush();
    }

    private Category find(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }
}
