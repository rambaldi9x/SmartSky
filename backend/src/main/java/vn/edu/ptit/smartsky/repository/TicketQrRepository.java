package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.TicketQr;
import java.util.Optional;
public interface TicketQrRepository extends JpaRepository<TicketQr, String> {
    Optional<TicketQr> findByBooking_PnrCodeIgnoreCase(String pnrCode);
}
