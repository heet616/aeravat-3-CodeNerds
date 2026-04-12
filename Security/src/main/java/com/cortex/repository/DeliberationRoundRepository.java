package com.cortex.repository;

import com.cortex.model.DeliberationRound;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * DeliberationRoundRepository: Data access for individual deliberation rounds
 */
@Repository
public interface DeliberationRoundRepository extends JpaRepository<DeliberationRound, String> {
    
    /**
     * Find all rounds for a specific case
     */
    List<DeliberationRound> findByDeliberationCaseIdOrderByRoundNumber(String caseId);
    
    /**
     * Count rounds for a case
     */
    long countByDeliberationCaseId(String caseId);
    
    /**
     * Find rounds that reached consensus
     */
    List<DeliberationRound> findByConsensusReachedTrue();
}
