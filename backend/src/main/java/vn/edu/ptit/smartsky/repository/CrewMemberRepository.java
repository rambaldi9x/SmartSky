package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.CrewMember;
public interface CrewMemberRepository extends JpaRepository<CrewMember, Integer> {
    boolean existsByLicenseNoIgnoreCase(String licenseNo);
}
