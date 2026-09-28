// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title EvidenceChainOfCustody
 * @notice Decentralized, EVM-based digital evidence chain of custody ledger with role-based
 *         access control, strict transfer state machine, and proof-of-condition tracking.
 */
contract EvidenceChainOfCustody is AccessControl {
    bytes32 public constant OFFICER_ROLE = keccak256("OFFICER_ROLE");
    bytes32 public constant CUSTODIAN_ROLE = keccak256("CUSTODIAN_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    enum CustodyStatus { 
        CheckedIn,          // 0: Evidence safely checked in with current custodian
        TransferRequested,  // 1: Transfer requested by receiving custodian
        TransferApproved    // 2: Transfer approved by IO or current custodian; awaiting receipt confirmation
    }

    struct CustodyRecord {
        address custodian;
        string ipfsHash;      // IPFS CID of proof photograph or initial media
        uint256 timestamp;
        string statusNote;
    }

    struct Evidence {
        string evidenceId;
        string encryptedMetadataHash; // IPFS CID of encrypted metadata JSON
        address currentCustodian;
        address assignedIO;
        CustodyStatus status;
        address pendingCustodian;
        uint256 recordCount;
        uint256 createdAt;
    }

    // Evidence ID => Evidence details
    mapping(string => Evidence) private _evidences;
    // Evidence ID => Record Index => CustodyRecord
    mapping(string => mapping(uint256 => CustodyRecord)) private _custodyHistory;
    // Enumerable list of evidence IDs
    string[] private _evidenceIds;
    // Existence check mapping
    mapping(string => bool) private _evidenceExists;

    // Events
    event EvidenceRegistered(
        string evidenceId, 
        address indexed io, 
        string encryptedMetadataHash, 
        string initialIpfsHash,
        uint256 timestamp
    );
    event TransferRequested(
        string evidenceId, 
        address indexed fromCustodian, 
        address indexed toCustodian,
        uint256 timestamp
    );
    event TransferApproved(
        string evidenceId, 
        address indexed approver, 
        address indexed pendingCustodian,
        uint256 timestamp
    );
    event TransferCancelled(
        string evidenceId,
        address indexed canceller,
        uint256 timestamp
    );
    event CustodyConfirmed(
        string evidenceId, 
        address indexed newCustodian, 
        string newIpfsHash, 
        string statusNote,
        uint256 timestamp
    );

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        // By default, deployer also gets OFFICER_ROLE and AUDITOR_ROLE for initial bootstrapping
        _grantRole(OFFICER_ROLE, msg.sender);
        _grantRole(AUDITOR_ROLE, msg.sender);
    }

    /**
     * @notice Registers a new evidence item.
     * @param _evidenceId Unique evidence identifier (e.g., ITEM-5075)
     * @param _encryptedMetadataHash IPFS CID of AES-256 encrypted metadata JSON
     * @param _initialIpfsHash IPFS CID of initial evidence photograph or file
     */
    function registerEvidence(
        string memory _evidenceId,
        string memory _encryptedMetadataHash,
        string memory _initialIpfsHash
    ) external onlyRole(OFFICER_ROLE) {
        require(bytes(_evidenceId).length > 0, "Evidence ID cannot be empty");
        require(bytes(_encryptedMetadataHash).length > 0, "Metadata CID cannot be empty");
        require(bytes(_initialIpfsHash).length > 0, "Initial media CID cannot be empty");
        require(!_evidenceExists[_evidenceId], "Evidence ID already exists");

        Evidence storage e = _evidences[_evidenceId];
        e.evidenceId = _evidenceId;
        e.encryptedMetadataHash = _encryptedMetadataHash;
        e.currentCustodian = msg.sender;
        e.assignedIO = msg.sender;
        e.status = CustodyStatus.CheckedIn;
        e.pendingCustodian = address(0);
        e.createdAt = block.timestamp;

        _custodyHistory[_evidenceId][0] = CustodyRecord({
            custodian: msg.sender,
            ipfsHash: _initialIpfsHash,
            timestamp: block.timestamp,
            statusNote: "Initial Registration and Intake"
        });
        e.recordCount = 1;

        _evidenceExists[_evidenceId] = true;
        _evidenceIds.push(_evidenceId);

        emit EvidenceRegistered(
            _evidenceId, 
            msg.sender, 
            _encryptedMetadataHash, 
            _initialIpfsHash, 
            block.timestamp
        );
    }

    /**
     * @notice Initiates a custody transfer request.
     * @param _evidenceId Unique evidence identifier
     */
    function requestCustodyTransfer(string memory _evidenceId) external onlyRole(CUSTODIAN_ROLE) {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        Evidence storage e = _evidences[_evidenceId];
        require(e.status == CustodyStatus.CheckedIn, "Evidence not available for transfer");
        require(msg.sender != e.currentCustodian, "Caller already current custodian");

        e.pendingCustodian = msg.sender;
        e.status = CustodyStatus.TransferRequested;

        emit TransferRequested(_evidenceId, e.currentCustodian, msg.sender, block.timestamp);
    }

    /**
     * @notice Approves a pending custody transfer.
     * @param _evidenceId Unique evidence identifier
     */
    function approveTransfer(string memory _evidenceId) external {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        Evidence storage e = _evidences[_evidenceId];
        require(
            msg.sender == e.assignedIO || msg.sender == e.currentCustodian || hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "Unauthorized approval: must be assigned IO, current custodian, or Admin"
        );
        require(e.status == CustodyStatus.TransferRequested, "No pending transfer request to approve");

        e.status = CustodyStatus.TransferApproved;

        emit TransferApproved(_evidenceId, msg.sender, e.pendingCustodian, block.timestamp);
    }

    /**
     * @notice Cancels or rejects a pending transfer request.
     * @param _evidenceId Unique evidence identifier
     */
    function cancelTransferRequest(string memory _evidenceId) external {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        Evidence storage e = _evidences[_evidenceId];
        require(
            e.status == CustodyStatus.TransferRequested || e.status == CustodyStatus.TransferApproved,
            "No active transfer to cancel"
        );
        require(
            msg.sender == e.pendingCustodian || 
            msg.sender == e.assignedIO || 
            msg.sender == e.currentCustodian || 
            hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "Unauthorized cancellation"
        );

        e.pendingCustodian = address(0);
        e.status = CustodyStatus.CheckedIn;

        emit TransferCancelled(_evidenceId, msg.sender, block.timestamp);
    }

    /**
     * @notice Confirms receipt of evidence by receiving custodian with mandatory proof-of-condition.
     * @param _evidenceId Unique evidence identifier
     * @param _proofIpfsHash IPFS CID of mandatory condition photograph
     * @param _statusNote Description of item condition upon receipt
     */
    function confirmReceipt(
        string memory _evidenceId,
        string memory _proofIpfsHash,
        string memory _statusNote
    ) external onlyRole(CUSTODIAN_ROLE) {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        Evidence storage e = _evidences[_evidenceId];
        require(e.status == CustodyStatus.TransferApproved, "Transfer has not been approved");
        require(msg.sender == e.pendingCustodian, "Sender is not designated pending custodian");
        require(bytes(_proofIpfsHash).length > 0, "Proof-of-condition IPFS CID is mandatory");

        e.currentCustodian = msg.sender;
        e.pendingCustodian = address(0);
        e.status = CustodyStatus.CheckedIn;

        _custodyHistory[_evidenceId][e.recordCount] = CustodyRecord({
            custodian: msg.sender,
            ipfsHash: _proofIpfsHash,
            timestamp: block.timestamp,
            statusNote: bytes(_statusNote).length > 0 ? _statusNote : "Custody confirmed"
        });
        e.recordCount++;

        emit CustodyConfirmed(_evidenceId, msg.sender, _proofIpfsHash, _statusNote, block.timestamp);
    }

    // --- VIEW FUNCTIONS ---

    function getEvidence(string memory _evidenceId) external view returns (Evidence memory) {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        return _evidences[_evidenceId];
    }

    function getCustodyHistory(string memory _evidenceId) external view returns (CustodyRecord[] memory) {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        uint256 count = _evidences[_evidenceId].recordCount;
        CustodyRecord[] memory records = new CustodyRecord[](count);
        for (uint256 i = 0; i < count; i++) {
            records[i] = _custodyHistory[_evidenceId][i];
        }
        return records;
    }

    function getCustodyRecord(string memory _evidenceId, uint256 _index) external view returns (CustodyRecord memory) {
        require(_evidenceExists[_evidenceId], "Evidence does not exist");
        require(_index < _evidences[_evidenceId].recordCount, "Index out of bounds");
        return _custodyHistory[_evidenceId][_index];
    }

    function getAllEvidenceIds() external view returns (string[] memory) {
        return _evidenceIds;
    }

    function getEvidenceCount() external view returns (uint256) {
        return _evidenceIds.length;
    }

    function evidenceExists(string memory _evidenceId) external view returns (bool) {
        return _evidenceExists[_evidenceId];
    }
}
