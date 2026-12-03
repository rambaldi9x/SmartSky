package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Aircraft;
public interface AircraftRepository extends JpaRepository<Aircraft, String> {}
