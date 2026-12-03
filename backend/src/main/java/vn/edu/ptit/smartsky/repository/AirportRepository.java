package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Airport;
public interface AirportRepository extends JpaRepository<Airport, String> {}
