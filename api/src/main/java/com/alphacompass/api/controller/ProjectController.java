package com.alphacompass.api.controller;

import java.net.URI;
import java.util.List;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.activity.ActivityResponse;
import com.alphacompass.api.dto.project.CreateProjectRequest;
import com.alphacompass.api.dto.project.ProjectCountsResponse;
import com.alphacompass.api.dto.project.ProjectFilter;
import com.alphacompass.api.dto.project.ProjectReferenceResponse;
import com.alphacompass.api.dto.project.ProjectResponse;
import com.alphacompass.api.dto.project.ProjectTab;
import com.alphacompass.api.dto.project.UpdateProjectRequest;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.service.ProjectService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/projects")
@RequiredArgsConstructor
@Tag(name = "Projects")
public class ProjectController {

    private final ProjectService projectService;

    @GetMapping
    @Operation(summary = "List projects in a tab, with optional search (code, quotation #, PO #, description) and filters")
    public Page<ProjectResponse> list(
            @RequestParam(defaultValue = "active") ProjectTab tab,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Project.Category category,
            @RequestParam(required = false) Project.WorkStatus workStatus,
            @RequestParam(required = false) Project.StatusToClient clientStatus,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return projectService.list(tab, new ProjectFilter(q, category, workStatus, clientStatus), pageable);
    }

    @GetMapping("/counts")
    @Operation(summary = "Project count per tab (Active / Cancelled / Archive), with the same search and filters")
    public ProjectCountsResponse counts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Project.Category category,
            @RequestParam(required = false) Project.WorkStatus workStatus,
            @RequestParam(required = false) Project.StatusToClient clientStatus) {
        return projectService.counts(new ProjectFilter(q, category, workStatus, clientStatus));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a project by id")
    public ProjectResponse get(@PathVariable Integer id) {
        return projectService.get(id);
    }

    @PostMapping
    @Operation(summary = "Create a project (admin). The project code is generated.")
    public ResponseEntity<ProjectResponse> create(@Valid @RequestBody CreateProjectRequest req) {
        ProjectResponse created = projectService.create(req);
        return ResponseEntity.created(URI.create("/api/v1/projects/" + created.id())).body(created);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update a project (admin). Only the fields you send are changed. "
            + "Send the version you loaded: 409 (code stale_version) if someone saved in between.")
    public ProjectResponse update(@PathVariable Integer id, @Valid @RequestBody UpdateProjectRequest req) {
        return projectService.update(id, req);
    }

    @PostMapping("/{id}/archive")
    @Operation(summary = "Archive a project (admin)")
    public ProjectResponse archive(@PathVariable Integer id) {
        return projectService.archive(id);
    }

    @PostMapping("/{id}/restore")
    @Operation(summary = "Restore an archived project (admin)")
    public ProjectResponse restore(@PathVariable Integer id) {
        return projectService.restore(id);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an archived project permanently (admin). Can't be undone.")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        projectService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/references")
    @Operation(summary = "Other projects sharing this project's quotation or PO")
    public List<ProjectReferenceResponse> references(@PathVariable Integer id) {
        return projectService.references(id);
    }

    @GetMapping("/{id}/activity")
    @Operation(summary = "A project's change history (newest first)")
    public Page<ActivityResponse> activity(
            @PathVariable Integer id,
            @ParameterObject @PageableDefault(size = 50, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return projectService.activity(id, pageable);
    }
}
