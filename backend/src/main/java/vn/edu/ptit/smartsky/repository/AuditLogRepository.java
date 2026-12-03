package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.AuditLog;
import java.util.List;
public interface AuditLogRepository extends JpaRepository<AuditLog, Integer> {
    List<AuditLog> findTop25ByOrderByCreatedAtDesc();
    List<AuditLog> findTop50ByOrderByCreatedAtDesc();
}
