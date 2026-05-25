package com.blackwolf.backend.dto;

import lombok.Data;
import java.util.List;

public class SuperAdminDTOs {

    // GlobalDashboard removed in Mythonos refactor — relied on deleted SOC entities ThreatEvent/Sensor/BlockedIP.
    @Data
    public static class GlobalDashboard {
        private int totalCompanies;
        private List<CompanySummary> companies;
    }

    @Data
    public static class CompanySummary {
        private String id;
        private String companyName;
        private String domain;
        private String plan;
        private String status;
    }
}
