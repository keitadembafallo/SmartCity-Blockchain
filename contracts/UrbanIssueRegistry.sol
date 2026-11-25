// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

contract UrbanIssueRegistry {

    address public immutable municipality;

    enum Status {
        Reported,
        Assigned,
        InProgress,
        Resolved,
        Closed
    }

    struct Issue {
        string issueId;
        string issueType;
        string location;
        string description;
        string reportDate;
        string priority;
        string reportedBy;
        string assignedTo;
        Status status;
        address creator;
        bool exists;
    }

    struct HistoryEntry {
        string action;
        string comment;
        string assignedTeam;
        Status status;
        uint256 timestamp;
        address actor;
    }

    mapping(string => Issue) private issues;
    mapping(string => HistoryEntry[]) private issueHistory;

    string[] private issueIds;

    event IssueCreated(
        string issueId,
        address indexed creator,
        uint256 timestamp
    );

    event TeamAssigned(
        string issueId,
        string team,
        address indexed actor
    );

    event StatusUpdated(
        string issueId,
        Status status,
        address indexed actor
    );

    event HistoryRecorded(
        string issueId,
        string action,
        address indexed actor,
        uint256 timestamp
    );

    modifier onlyMunicipality() {
        require(
            msg.sender == municipality,
            "Only municipality can perform this action"
        );
        _;
    }

    modifier issueExists(string memory _issueId) {
        require(issues[_issueId].exists, "Issue does not exist");
        _;
    }

    constructor() {
        municipality = msg.sender;
    }

    function createIssue(
        string memory _issueId,
        string memory _issueType,
        string memory _location,
        string memory _description,
        string memory _reportDate,
        string memory _priority,
        string memory _reportedBy
    ) external {
        require(bytes(_issueId).length > 0, "Issue ID required");
        require(bytes(_issueType).length > 0, "Issue type required");
        require(bytes(_location).length > 0, "Location required");
        require(bytes(_description).length > 0, "Description required");
        require(bytes(_reportDate).length > 0, "Report date required");
        require(bytes(_priority).length > 0, "Priority required");
        require(bytes(_reportedBy).length > 0, "Reporter required");

        require(!issues[_issueId].exists, "Issue ID already exists");

        issues[_issueId] = Issue({
            issueId: _issueId,
            issueType: _issueType,
            location: _location,
            description: _description,
            reportDate: _reportDate,
            priority: _priority,
            reportedBy: _reportedBy,
            assignedTo: "",
            status: Status.Reported,
            creator: msg.sender,
            exists: true
        });

        issueIds.push(_issueId);

        _recordHistory(
            _issueId,
            "CREATED",
            "Urban issue reported",
            ""
        );

        emit IssueCreated(_issueId, msg.sender, block.timestamp);
    }

    function getIssue(
        string memory _issueId
    )
        external
        view
        issueExists(_issueId)
        returns (Issue memory)
    {
        return issues[_issueId];
    }

    function assignTeam(
        string memory _issueId,
        string memory _team,
        string memory _comment
    )
        external
        onlyMunicipality
        issueExists(_issueId)
    {
        require(bytes(_team).length > 0, "Team name required");

        Issue storage issue = issues[_issueId];

        require(
            issue.status == Status.Reported,
            "Issue must be Reported"
        );

        issue.assignedTo = _team;
        issue.status = Status.Assigned;

        _recordHistory(
            _issueId,
            "TEAM_ASSIGNED",
            _comment,
            _team
        );

        emit TeamAssigned(_issueId, _team, msg.sender);
        emit StatusUpdated(_issueId, Status.Assigned, msg.sender);
    }

    function updateStatus(
        string memory _issueId,
        Status _newStatus,
        string memory _comment
    )
        external
        onlyMunicipality
        issueExists(_issueId)
    {
        Issue storage issue = issues[_issueId];

        require(
            uint8(_newStatus) == uint8(issue.status) + 1,
            "Invalid status transition"
        );

        issue.status = _newStatus;

        _recordHistory(
            _issueId,
            "STATUS_UPDATED",
            _comment,
            issue.assignedTo
        );

        emit StatusUpdated(_issueId, _newStatus, msg.sender);
    }

    function getHistory(
        string memory _issueId
    )
        external
        view
        issueExists(_issueId)
        returns (HistoryEntry[] memory)
    {
        return issueHistory[_issueId];
    }

    function getIssueCount() external view returns (uint256) {
        return issueIds.length;
    }

    function getIssueIdAt(
        uint256 _index
    ) external view returns (string memory) {
        require(_index < issueIds.length, "Index out of bounds");
        return issueIds[_index];
    }

    function _recordHistory(
        string memory _issueId,
        string memory _action,
        string memory _comment,
        string memory _team
    ) internal {
        Issue storage issue = issues[_issueId];

        issueHistory[_issueId].push(
            HistoryEntry({
                action: _action,
                comment: _comment,
                assignedTeam: _team,
                status: issue.status,
                timestamp: block.timestamp,
                actor: msg.sender
            })
        );

        emit HistoryRecorded(
            _issueId,
            _action,
            msg.sender,
            block.timestamp
        );
    }
}
