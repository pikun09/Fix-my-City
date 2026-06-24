package com.fixmycity.service;

import com.fixmycity.model.Comment;
import com.fixmycity.model.Issue;
import com.fixmycity.repository.CommentRepository;
import com.fixmycity.repository.IssueRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class AutoResolutionScheduler {

    @Autowired
    private IssueRepository issueRepository;

    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private GeminiService geminiService;

    @Autowired
    private IssueService issueService;

    // Runs every 15 seconds to check for unattended tickets
    @Scheduled(fixedDelay = 15000)
    public void checkPendingIssuesForAiResponse() {
        List<Issue> reportedIssues = issueRepository.findByStatus("REPORTED");
        LocalDateTime now = LocalDateTime.now();

        for (Issue issue : reportedIssues) {
            // Check if ticket was created more than 2 minutes ago
            if (issue.getCreatedAt().plusMinutes(2).isBefore(now)) {
                // Verify if an AI response has already been posted to prevent duplicate generation
                List<Comment> comments = commentRepository.findByIssueIdOrderByCreatedAtAsc(issue.getId());
                boolean hasAiComment = comments.stream().anyMatch(Comment::isAiResponse);

                if (!hasAiComment) {
                    System.out.println("[AutoResolutionScheduler] Generating AI plan for issue #" + issue.getId() + " - " + issue.getTitle());
                    
                    // Call Gemini API to generate the plan
                    String aiResponse = geminiService.generateResolutionPlan(
                        issue.getCategory(),
                        issue.getTitle(),
                        issue.getDescription(),
                        issue.getLocationName()
                    );
                    
                    // Store the generated plan in comments history and broadcast to WebSockets
                    issueService.addComment(issue.getId(), null, aiResponse, true);
                }
            }
        }
    }
}
