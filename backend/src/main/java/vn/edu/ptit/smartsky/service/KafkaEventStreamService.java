package vn.edu.ptit.smartsky.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import vn.edu.ptit.smartsky.config.KafkaTopicConfig;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedDeque;

@Service
public class KafkaEventStreamService {
    private static final Logger log = LoggerFactory.getLogger(KafkaEventStreamService.class);
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("HH:mm:ss dd/MM");

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final Deque<Map<String, Object>> liveEvents = new ConcurrentLinkedDeque<>();

    public KafkaEventStreamService(KafkaTemplate<String, String> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }

    public void publish(String topic, String key, String message) {
        recordLocalEvent(topic, key, message);
        try {
            kafkaTemplate.send(topic, key, message);
        } catch (Exception ex) {
            log.debug("Kafka broker offline fallback (recorded locally) [{}]: {}", topic, ex.getMessage());
        }
    }

    @KafkaListener(topics = {
            KafkaTopicConfig.TOPIC_FLIGHT_STATUS,
            KafkaTopicConfig.TOPIC_BOOKING_QR,
            KafkaTopicConfig.TOPIC_BAGGAGE_RFID,
            KafkaTopicConfig.TOPIC_GROUND_IOT
    }, groupId = "smartsky-occ-monitor")
    public void onKafkaEvent(String payload) {
        log.info("[Kafka Consumer Stream] {}", payload);
    }

    private void recordLocalEvent(String topic, String key, String message) {
        liveEvents.addFirst(Map.of(
                "time", LocalDateTime.now().format(FMT),
                "topic", topic,
                "key", key,
                "message", message
        ));
        while (liveEvents.size() > 30) {
            liveEvents.removeLast();
        }
    }

    public List<Map<String, Object>> getRecentEvents() {
        return new ArrayList<>(liveEvents);
    }
}
