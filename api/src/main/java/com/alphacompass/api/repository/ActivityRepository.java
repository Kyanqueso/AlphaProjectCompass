package com.alphacompass.api.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.alphacompass.api.entity.Activity;

public interface ActivityRepository extends JpaRepository<Activity, Integer> {

    // A project's activity, paged, with the user loaded
    @EntityGraph(attributePaths = "user")
    Page<Activity> findByProjectId(Integer projectId, Pageable pageable);

    @Modifying
    @Query("delete from Activity a where a.project.id = :projectId")
    void deleteByProjectId(@Param("projectId") Integer projectId);
}
