package com.alphacompass.api.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "submission_rounds",
       uniqueConstraints = @UniqueConstraint(columnNames = {"project_id", "round_no"}))
@Getter @Setter
@NoArgsConstructor
public class SubmissionRound {

    public enum Decision { awaiting, approved, disapproved }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id")
    private Project project;

    @Column(nullable = false)
    private Integer roundNo;

    private LocalDateTime submittedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submitted_by")
    private User submittedBy;           // the admin who sent it ("Sent by ...")

    @Enumerated(EnumType.STRING)
    private Decision decision;

    private LocalDateTime decidedAt;        // null while awaiting

    @Column(columnDefinition = "TEXT")
    private String clientNote;
}
