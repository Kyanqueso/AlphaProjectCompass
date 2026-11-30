package com.alphacompass.api.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.entity.PurchaseOrder;
import com.alphacompass.api.entity.Quotation;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.repository.PurchaseOrderRepository;
import com.alphacompass.api.repository.QuotationRepository;
import com.alphacompass.api.repository.UserRepository;
import com.alphacompass.api.service.UserService;

import lombok.RequiredArgsConstructor;

// Dev profile only: on an empty database, creates sample data so Swagger is usable right away
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DevDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private final UserRepository userRepository;
    private final QuotationRepository quotationRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final UserService userService;

    @Value("${app.dev-user.id}")
    private String devUserId;

    @Value("${app.dev-user.email}")
    private String devUserEmail;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;     // already seeded
        }

        userService.createUser(devUserId, "Dev Admin", devUserEmail, User.Role.admin);
        userService.createUser("dev-viewer", "Dev Viewer", "viewer@dev.local", User.Role.viewer);

        Quotation quotation = new Quotation();
        quotation.setQuotationNo("Q-2026-0001");
        quotationRepository.save(quotation);

        PurchaseOrder po = new PurchaseOrder();
        po.setPoNo("PO-2026-0001");
        po.setQuotation(quotation);
        purchaseOrderRepository.save(po);

        log.info("Dev data seeded: users {} and dev-viewer, quotation Q-2026-0001, PO PO-2026-0001", devUserId);
    }
}
