package com.blackwolf.backend.service;

import com.blackwolf.backend.dto.SuperAdminDTOs.*;
import com.blackwolf.backend.model.Company;
import com.blackwolf.backend.repository.CompanyRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SuperAdminService {

    @Autowired
    private CompanyRepository companyRepository;

    // Removed in Mythonos refactor — relied on deleted SOC entities Sensor, ThreatEvent, BlockedIP.
    public GlobalDashboard getGlobalDashboard() {
        List<Company> companies = companyRepository.findAll();
        GlobalDashboard dashboard = new GlobalDashboard();
        dashboard.setTotalCompanies(companies.size());
        dashboard.setCompanies(companies.stream().map(this::toSummary).collect(Collectors.toList()));
        return dashboard;
    }

    public List<CompanySummary> getAllCompanies() {
        return companyRepository.findAll().stream()
                .map(this::toSummary)
                .collect(Collectors.toList());
    }

    private CompanySummary toSummary(Company c) {
        CompanySummary s = new CompanySummary();
        s.setId(c.getId());
        s.setCompanyName(c.getCompanyName());
        s.setDomain(c.getDomain());
        s.setPlan(c.getPlan());
        s.setStatus(c.getStatus());
        return s;
    }
}
