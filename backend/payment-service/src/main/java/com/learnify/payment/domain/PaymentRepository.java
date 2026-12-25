package com.learnify.payment.domain;

import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.id = :id")
    Optional<Payment> findForUpdate(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.provider = :provider AND p.providerOrderId = :orderId")
    Optional<Payment> findByOrderForUpdate(@Param("provider") String provider, @Param("orderId") String orderId);

    /** Purchases of one course by one buyer complete one after another, until the transaction ends. */
    @Query(value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) l", nativeQuery = true)
    Integer lockPurchase(@Param("key") String key);

    @Query("""
            SELECT p FROM Payment p WHERE p.userId = :userId AND p.courseId = :courseId AND p.status = 'created'
            AND p.provider = :provider AND p.amount = :amount ORDER BY p.createdAt DESC""")
    List<Payment> findOpenCourseOrders(@Param("userId") UUID userId, @Param("courseId") UUID courseId,
                                       @Param("provider") String provider, @Param("amount") BigDecimal amount);

    @Modifying
    @Transactional
    @Query("UPDATE Payment p SET p.returnUrl = :returnUrl WHERE p.id = :id")
    void updateReturnUrl(@Param("id") UUID id, @Param("returnUrl") String returnUrl);

    @Query(value = """
            SELECT id FROM payments
            WHERE status IN ('created', 'failed') AND provider <> 'simulated'
              AND created_at BETWEEN now() - interval '3 days' AND now() - interval '2 minutes'
              AND (last_checked_at IS NULL OR last_checked_at < now() - GREATEST(interval '2 minutes', (now() - created_at) / 4))
            ORDER BY last_checked_at NULLS FIRST LIMIT 20""", nativeQuery = true)
    List<UUID> findDueForCheck();

    boolean existsByUserIdAndCourseIdAndStatus(UUID userId, UUID courseId, String status);

    List<Payment> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Page<Payment> findByStatus(String status, Pageable pageable);

    long countByStatus(String status);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.status = 'completed'")
    BigDecimal totalRevenue();

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.status = 'completed' AND p.completedAt >= :since")
    BigDecimal revenueSince(@Param("since") Instant since);
}
