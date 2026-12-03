package vn.edu.ptit.smartsky.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.Route;
public interface RouteRepository extends JpaRepository<Route, Integer> {
    boolean existsByOriginCodeAndDestCode(String originCode, String destCode);
}
