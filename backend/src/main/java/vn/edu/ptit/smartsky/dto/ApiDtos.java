package vn.edu.ptit.smartsky.dto;

import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;

public class ApiDtos {
    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank String username
    ) {}

    public record LoginResponse(
            String token,
            String username,
            String fullName,
            String role,
            long expiresInMinutes
    ) {}

    public record AirportRequest(
            @NotBlank @Pattern(regexp = "^[A-Za-z]{3}$", message = "Mã sân bay chuẩn IATA phải gồm đúng 3 chữ cái") String airportCode,
            @NotBlank String name,
            @NotBlank String city,
            @Min(1) int gatesCount
    ) {}

    public record AirportUpdateRequest(
            @NotBlank String name,
            @NotBlank String city,
            @Min(1) int gatesCount,
            String status
    ) {}

    public record RouteRequest(
            @NotBlank String originCode,
            @NotBlank String destCode,
            @Min(50) int distanceKm,
            @Min(20) int stdDurationMin
    ) {}

    public record FlightCreateRequest(
            @NotBlank String flightNo,
            @NotNull Integer routeId,
            @NotBlank String aircraftId,
            @NotBlank String depTime,
            @NotBlank String arrTime,
            @NotBlank String gate
    ) {}

    public record FlightStatusRequest(
            @NotBlank String status
    ) {}

    public record FlightGateRequest(
            @NotBlank String gate
    ) {}

    public record AircraftCreateRequest(
            @NotBlank String aircraftId,
            @NotBlank String model,
            @Min(20) int seatCapacity,
            @DecimalMin("100.0") double hourLimit
    ) {}

    public record AircraftHoursRequest(
            @DecimalMin("0.5") @DecimalMax("500.0") double addHours
    ) {}

    public record CrewCreateRequest(
            @NotBlank String fullName,
            @NotBlank String role,
            @NotBlank String licenseNo,
            Double monthlyHours,
            String status
    ) {}

    public record CrewUpdateRequest(
            @NotBlank String fullName,
            @NotBlank String role,
            @NotBlank String licenseNo,
            String status
    ) {}

    public record CrewAssignRequest(
            @NotNull Integer flightId,
            @NotNull Integer crewId
    ) {}

    public record PassengerRequest(
            @NotBlank String fullName,
            @NotBlank String idCard,
            String email,
            String phone,
            String loyaltyTier
    ) {}

    public record BookingCreateRequest(
            @NotBlank String fullName,
            @NotBlank String idCard,
            String email,
            String phone,
            @NotNull Integer flightId,
            @NotBlank String seatNo,
            @NotBlank String cabinClass
    ) {}

    public record QrCheckinRequest(
            @NotBlank String qrOrPnr,
            String gate
    ) {}

    public record BaggageCreateRequest(
            @NotBlank String pnrCode,
            @DecimalMin("0.5") @DecimalMax("60.0") double weightKg
    ) {}

    public record MaintenanceCreateRequest(
            @NotBlank String aircraftId,
            @NotBlank String checkType,
            @NotBlank String scheduledDate,
            String notes
    ) {}

    public record AiPredictRequest(
            @NotNull Integer flightId,
            @NotBlank String weather,
            @NotBlank String trafficDensity,
            @Min(0) @Max(100) int groundPct
    ) {}

    public record AiPredictResponse(
            String flightNo,
            int delayProb,
            String riskLevel,
            List<String> recommendations
    ) {}

    public record DashboardSummary(
            long totalFlights,
            double onTimeRate,
            long totalRevenueVnd,
            long activeTickets,
            long activeAlerts,
            boolean iotRunning,
            List<Map<String, Object>> revenueByRoute,
            List<Map<String, Object>> otpTrend,
            List<Map<String, Object>> recentEvents,
            List<Map<String, Object>> routeShares,
            Map<String, Object> aiHighlight,
            List<Map<String, Object>> upcomingFlights,
            long checkedInTickets,
            long totalBaggages
    ) {}
}
