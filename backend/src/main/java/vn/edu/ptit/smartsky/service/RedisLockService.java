package vn.edu.ptit.smartsky.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RedisLockService {
    private static final Logger log = LoggerFactory.getLogger(RedisLockService.class);
    private final StringRedisTemplate redisTemplate;
    private final long seatLockTtlMinutes;
    // Fallback in-memory lock if Redis container is temporarily unreachable in standalone dev
    private final Map<String, Long> localLocks = new ConcurrentHashMap<>();

    public RedisLockService(
            StringRedisTemplate redisTemplate,
            @Value("${smartsky.seat-lock.ttl-minutes:10}") long seatLockTtlMinutes) {
        this.redisTemplate = redisTemplate;
        this.seatLockTtlMinutes = seatLockTtlMinutes;
    }

    public boolean tryLockSeat(Integer flightId, String seatNo, String holder) {
        String key = "smartsky:lock:seat:" + flightId + ":" + seatNo.trim().toUpperCase();
        try {
            Boolean acquired = redisTemplate.opsForValue()
                    .setIfAbsent(key, holder, Duration.ofMinutes(seatLockTtlMinutes));
            return Boolean.TRUE.equals(acquired);
        } catch (Exception ex) {
            log.debug("Redis fallback seat lock for {}: {}", key, ex.getMessage());
            long now = System.currentTimeMillis();
            localLocks.entrySet().removeIf(e -> e.getValue() < now);
            return localLocks.putIfAbsent(key, now + seatLockTtlMinutes * 60_000L) == null;
        }
    }

    public boolean markQrUsedOnce(String pnrCode) {
        String key = "smartsky:qr:used:" + pnrCode.trim().toUpperCase();
        try {
            Boolean firstScan = redisTemplate.opsForValue()
                    .setIfAbsent(key, String.valueOf(System.currentTimeMillis()), Duration.ofDays(7));
            return Boolean.TRUE.equals(firstScan);
        } catch (Exception ex) {
            log.debug("Redis fallback one-time QR scan for {}: {}", key, ex.getMessage());
            return localLocks.putIfAbsent(key, Long.MAX_VALUE) == null;
        }
    }

    public void releaseSeatLock(Integer flightId, String seatNo) {
        String key = "smartsky:lock:seat:" + flightId + ":" + seatNo.trim().toUpperCase();
        try {
            redisTemplate.delete(key);
        } catch (Exception ex) {
            localLocks.remove(key);
        }
    }

    public void releaseQrUsedOnce(String pnrCode) {
        String key = "smartsky:qr:used:" + pnrCode.trim().toUpperCase();
        try {
            redisTemplate.delete(key);
        } catch (Exception ex) {
            localLocks.remove(key);
        }
    }
}
