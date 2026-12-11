package com.pravegdynamics.flights;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SavedFlightRepository extends JpaRepository<SavedFlight, Long> {

    List<SavedFlight> findTop50ByOrderByCreatedAtDesc();
}
