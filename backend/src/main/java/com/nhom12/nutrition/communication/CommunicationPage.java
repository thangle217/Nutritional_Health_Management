package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

public record CommunicationPage<T>(List<T> content, boolean hasNext) {
    static int size(Pageable page) {
        return Math.min(100, page.getPageSize());
    }

    static long offset(Pageable page) {
        return (long) page.getPageNumber() * size(page);
    }

    static String direction(Pageable page) {
        for (Sort.Order order : page.getSort()) {
            if (!order.getProperty().equals("createdAt")) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_SORT", "Chỉ hỗ trợ sắp xếp theo createdAt");
            }
        }
        Sort.Order order = page.getSort().getOrderFor("createdAt");
        return order != null && order.isAscending() ? " ASC" : " DESC";
    }

    static <T> CommunicationPage<T> from(List<T> rows, Pageable page) {
        int limit = size(page);
        return new CommunicationPage<>(rows.stream().limit(limit).toList(), rows.size() > limit);
    }
}
