package com.cortex.repository;

import com.cortex.model.DeliberationCase;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * DeliberationCaseRepository: Data access for deliberation cases
 */
@Repository
public interface DeliberationCaseRepository extends JpaRepository<DeliberationCase, String> {
    
    /**
     * Find all cases for a specific patient
     */
    List<DeliberationCase> findByPatientId(String patientId);
    
    /**
     * Find the most recent case for a patient
     */
    Optional<DeliberationCase> findFirstByPatientIdOrderByCreatedAtDesc(String patientId);
    
    /**
     * Count cases that reached consensus
     */
    long countByConsensusReached(boolean consensusReached);
    
    /**
     * Find cases escalated to human review
     */
    List<DeliberationCase> findByEscalatedToHumanTrue();
}
