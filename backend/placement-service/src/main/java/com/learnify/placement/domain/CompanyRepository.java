package com.learnify.placement.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyRepository extends JpaRepository<Company, UUID> {

    List<Company> findAllByOrderByNameAsc();

    List<Company> findByMouSignedOnIsNotNullOrderByNameAsc();

    Optional<Company> findByNameIgnoreCase(String name);
}
