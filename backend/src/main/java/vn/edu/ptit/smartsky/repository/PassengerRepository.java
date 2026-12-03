package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Passenger;
import java.util.Optional;
public interface PassengerRepository extends JpaRepository<Passenger, Integer> {
    Optional<Passenger> findByIdCard(String idCard);
}
