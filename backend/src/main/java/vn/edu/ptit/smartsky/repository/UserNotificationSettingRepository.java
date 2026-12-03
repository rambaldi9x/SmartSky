package vn.edu.ptit.smartsky.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ptit.smartsky.entity.UserNotificationSetting;

public interface UserNotificationSettingRepository extends JpaRepository<UserNotificationSetting, String> {
}
