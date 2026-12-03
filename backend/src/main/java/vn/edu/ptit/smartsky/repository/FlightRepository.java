package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Flight;
public interface FlightRepository extends JpaRepository<Flight, Integer> {
    boolean existsByFlightNo(String flightNo);
}
