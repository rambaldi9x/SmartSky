package vn.edu.ptit.smartsky;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SmartSkyApplication {
    public static void main(String[] args) {
        SpringApplication.run(SmartSkyApplication.class, args);
    }
}
