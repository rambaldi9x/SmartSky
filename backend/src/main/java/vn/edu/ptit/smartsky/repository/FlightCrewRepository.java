package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.FlightCrewAssignment;
public interface FlightCrewRepository extends JpaRepository<FlightCrewAssignment, Integer> {
    void deleteByCrew_CrewId(Integer crewId);
}
