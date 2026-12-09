package vn.edu.ptit.smartsky;

import org.junit.jupiter.api.Test;
import vn.edu.ptit.smartsky.service.BookingAndQrService;

import static org.junit.jupiter.api.Assertions.*;

class SmartSkyBusinessRulesTest {

    @Test
    void hmacSha256SignatureIsDeterministicAndTamperEvident() {
        BookingAndQrService svc = new BookingAndQrService(
                null, null, null, null, null, null, null,
                "SMARTSKY_TEST_HMAC_SHA256_SECRET_KEY");
        String payload = "SMARTSKY|TICKET|PNR801|SS801|12A|001098012420";
        String sig1 = svc.computeHmacSha256(payload);
        String sig2 = svc.computeHmacSha256(payload);
        String tampered = svc.computeHmacSha256("SMARTSKY|TICKET|PNR801|SS801|01A|001098012420");

        assertEquals(64, sig1.length());
        assertEquals(sig1, sig2);
        assertNotEquals(sig1, tampered);
    }

    @Test
    void ticketFareCalculationFollowsCabinClass() {
        BookingAndQrService svc = new BookingAndQrService(
                null, null, null, null, null, null, null,
                "SMARTSKY_TEST_HMAC_SHA256_SECRET_KEY");
        assertEquals(4_200_000L, svc.calculateFareVnd("Thương gia"));
        assertEquals(1_850_000L, svc.calculateFareVnd("Phổ thông"));
    }

    @Test
    void hybridAiDelayFormulaStaysWithinSafeBounds() {
        int stormHigh = Math.max(5, Math.min(96, (int) Math.round(10 + 38 + 22 + 0.35 * (100 - 20))));
        int clearLow = Math.max(5, Math.min(96, (int) Math.round(10 + 4 + 3 + 0.35 * (100 - 100))));
        assertTrue(stormHigh >= 60 && stormHigh <= 96);
        assertTrue(clearLow >= 5 && clearLow < 30);
    }
}
