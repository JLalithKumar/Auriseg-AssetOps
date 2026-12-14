package com.assetops.asset;

import com.assetops.category.Category;
import com.assetops.category.CategoryRepository;
import com.assetops.common.PageData;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AssetService {
    private final AssetRepository repository;
    private final CategoryRepository categories;

    public AssetService(AssetRepository repository, CategoryRepository categories) {
        this.repository = repository;
        this.categories = categories;
    }

    public PageData<AssetView> list(String q, Long categoryId, AssetStatus status, Pageable page) {
        return PageData.from(repository.search(q.strip(), categoryId, status, page)
                .map(AssetView::from));
    }

    public AssetView get(Long id) {
        return AssetView.from(find(id));
    }

    @Transactional
    public AssetView create(AssetInput input) {
        var value = new Asset(category(input.categoryId()), input.name().strip(), input.serialNumber().strip(),
                input.status(), input.location().strip());
        return AssetView.from(repository.save(value));
    }

    @Transactional
    public AssetView replace(Long id, AssetInput input) {
        var value = find(id);
        value.update(category(input.categoryId()), input.name().strip(), input.serialNumber().strip(),
                input.status(), input.location().strip());
        repository.flush();
        return AssetView.from(value);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(find(id));
        repository.flush();
    }

    private Asset find(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found"));
    }

    private Category category(Long id) {
        return categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }
}
