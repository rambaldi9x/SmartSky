package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Booking;
public interface BookingRepository extends JpaRepository<Booking, String> {
    boolean existsByFlight_FlightIdAndSeatNoIgnoreCaseAndStatusNot(Integer flightId, String seatNo, String excludedStatus);
}
