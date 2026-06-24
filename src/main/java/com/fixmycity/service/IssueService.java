package com.fixmycity.service;

import com.fixmycity.model.Comment;
import com.fixmycity.model.Issue;
import com.fixmycity.model.User;
import com.fixmycity.repository.CommentRepository;
import com.fixmycity.repository.IssueRepository;
import com.fixmycity.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class IssueService {

    @Autowired
    private IssueRepository issueRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    public Issue reportIssue(Issue issue) {
        Issue saved = issueRepository.save(issue);
        // Award points to reporter
        if (saved.getReportedBy() != null) {
            User reporter = saved.getReportedBy();
            reporter.setPoints(reporter.getPoints() + 20); // 20 points for reporting
            userRepository.save(reporter);
        }
        
        // Broadcast new issue to WebSockets
        broadcastUpdate("NEW_ISSUE", saved);
        return saved;
    }

    public List<Issue> getAllIssues() {
        return issueRepository.findAllByOrderByCreatedAtDesc();
    }

    public Optional<Issue> getIssueById(Long id) {
        return issueRepository.findById(id);
    }

    public Issue upvoteIssue(Long issueId, Long userId) {
        Optional<Issue> issueOpt = issueRepository.findById(issueId);
        Optional<User> userOpt = userRepository.findById(userId);
        
        if (issueOpt.isPresent() && userOpt.isPresent()) {
            Issue issue = issueOpt.get();
            User voter = userOpt.get();
            
            // Increment upvotes
            issue.setUpvotes(issue.getUpvotes() + 1);
            Issue saved = issueRepository.save(issue);
            
            // Give points to reporter (+10) and voter (+5)
            User reporter = issue.getReportedBy();
            if (reporter != null) {
                reporter.setPoints(reporter.getPoints() + 10);
                userRepository.save(reporter);
            }
            voter.setPoints(voter.getPoints() + 5);
            userRepository.save(voter);
            
            broadcastUpdate("ISSUE_UPVOTED", saved);
            return saved;
        }
        return null;
    }

    public Issue resolveIssue(Long issueId, Long officialId) {
        Optional<Issue> issueOpt = issueRepository.findById(issueId);
        Optional<User> officialOpt = userRepository.findById(officialId);
        
        if (issueOpt.isPresent()) {
            Issue issue = issueOpt.get();
            issue.setStatus("RESOLVED");
            issue.setResolvedAt(LocalDateTime.now());
            if (officialOpt.isPresent()) {
                issue.setAssignedTo(officialOpt.get());
            }
            Issue saved = issueRepository.save(issue);
            
            // Award resolution points to reporter (+50)
            User reporter = issue.getReportedBy();
            if (reporter != null) {
                reporter.setPoints(reporter.getPoints() + 50);
                userRepository.save(reporter);
            }
            
            broadcastUpdate("ISSUE_RESOLVED", saved);
            return saved;
        }
        return null;
    }

    public void deleteIssue(Long issueId) {
        issueRepository.deleteById(issueId);
        // Broadcast deletion event
        messagingTemplate.convertAndSend("/topic/issues", "{\"type\":\"ISSUE_DELETED\",\"id\":" + issueId + "}");
    }

    public Comment addComment(Long issueId, Long authorId, String message, boolean isAi) {
        Optional<Issue> issueOpt = issueRepository.findById(issueId);
        if (issueOpt.isPresent()) {
            User author = null;
            if (authorId != null) {
                author = userRepository.findById(authorId).orElse(null);
            }
            Comment comment = new Comment(issueOpt.get(), author, message, isAi);
            Comment saved = commentRepository.save(comment);
            
            // Broadcast the comment to issue-specific subscribers
            messagingTemplate.convertAndSend("/topic/comments/" + issueId, saved);
            return saved;
        }
        return null;
    }

    public List<Comment> getComments(Long issueId) {
        return commentRepository.findByIssueIdOrderByCreatedAtAsc(issueId);
    }

    private void broadcastUpdate(String eventType, Issue issue) {
        try {
            String json = String.format(
                "{\"type\":\"%s\",\"id\":%d,\"title\":\"%s\",\"category\":\"%s\",\"status\":\"%s\",\"latitude\":%f,\"longitude\":%f,\"locationName\":\"%s\",\"upvotes\":%d}",
                eventType, issue.getId(), issue.getTitle().replace("\"", "\\\""), issue.getCategory(), issue.getStatus(),
                issue.getLatitude(), issue.getLongitude(), 
                issue.getLocationName() != null ? issue.getLocationName().replace("\"", "\\\"") : "",
                issue.getUpvotes()
            );
            messagingTemplate.convertAndSend("/topic/issues", json);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
