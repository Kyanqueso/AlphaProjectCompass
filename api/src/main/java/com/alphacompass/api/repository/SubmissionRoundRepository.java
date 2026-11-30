package com.alphacompass.api.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.alphacompass.api.entity.SubmissionRound;
import com.alphacompass.api.entity.SubmissionRound.Decision;

public interface SubmissionRoundRepository extends JpaRepository<SubmissionRound, Integer> {

    // All rounds of a project: round 1, 2, 3...
    List<SubmissionRound> findByProjectIdOrderByRoundNoAsc(Integer projectId);

    // Latest round of a project (used to compute the next round_no)
    Optional<SubmissionRound> findTopByProjectIdOrderByRoundNoDesc(Integer projectId);

    // [projectId, count] for each of these projects that has rounds with this decision
    @Query("""
            select r.project.id, count(r) from SubmissionRound r
            where r.project.id in :projectIds and r.decision = :decision
            group by r.project.id
            """)
    List<Object[]> countByDecision(@Param("projectIds") Collection<Integer> projectIds, @Param("decision") Decision decision);

    @Modifying
    @Query("delete from SubmissionRound r where r.project.id = :projectId")
    void deleteByProjectId(@Param("projectId") Integer projectId);
}
