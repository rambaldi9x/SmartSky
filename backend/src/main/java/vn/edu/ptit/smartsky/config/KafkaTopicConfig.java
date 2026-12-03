package vn.edu.ptit.smartsky.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaTopicConfig {
    public static final String TOPIC_FLIGHT_STATUS = "flight.status";
    public static final String TOPIC_BOOKING_QR = "booking.qr";
    public static final String TOPIC_BAGGAGE_RFID = "baggage.rfid";
    public static final String TOPIC_GROUND_IOT = "ground.iot";

    @Bean
    public NewTopic flightStatusTopic() {
        return TopicBuilder.name(TOPIC_FLIGHT_STATUS).partitions(2).replicas(1).build();
    }

    @Bean
    public NewTopic bookingQrTopic() {
        return TopicBuilder.name(TOPIC_BOOKING_QR).partitions(2).replicas(1).build();
    }

    @Bean
    public NewTopic baggageRfidTopic() {
        return TopicBuilder.name(TOPIC_BAGGAGE_RFID).partitions(2).replicas(1).build();
    }

    @Bean
    public NewTopic groundIotTopic() {
        return TopicBuilder.name(TOPIC_GROUND_IOT).partitions(2).replicas(1).build();
    }
}
