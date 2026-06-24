package com.fixmycity.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "comments")
public class Comment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "issue_id", nullable = false)
    private Issue issue;

    @ManyToOne
    @JoinColumn(name = "author_id")
    private User author; // Can be null if it's an AI-generated response

    @Column(nullable = false, length = 2000)
    private String message;

    @Column(nullable = false)
    private boolean isAiResponse = false;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Comment() {
        this.createdAt = LocalDateTime.now();
        this.isAiResponse = false;
    }

    public Comment(Issue issue, User author, String message, boolean isAiResponse) {
        this();
        this.issue = issue;
        this.author = author;
        this.message = message;
        this.isAiResponse = isAiResponse;
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Issue getIssue() { return issue; }
    public void setIssue(Issue issue) { this.issue = issue; }

    public User getAuthor() { return author; }
    public void setAuthor(User author) { this.author = author; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public boolean isAiResponse() { return isAiResponse; }
    public void setAiResponse(boolean isAiResponse) { this.isAiResponse = isAiResponse; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
