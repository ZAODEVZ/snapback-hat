// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// SNAPBACK Hats (test). Anyone mints their own hat: their logo on the SNAPBACK snapback,
/// the image stored on Base itself (as contract code, SSTORE2 style), metadata built onchain.
/// No owner, no admin, no fees beyond gas. Each person signs with their own wallet.
contract SnapbackHats is ERC721 {
    uint256 public totalSupply;
    uint256 public constant MAX_IMAGE = 24_000; // bytes of data URI, one code chunk

    mapping(uint256 => address) private _image; // pointer to the code holding the data URI
    mapping(uint256 => string) private _name;

    event HatMinted(uint256 indexed id, address indexed maker, string name);

    constructor() ERC721("SNAPBACK Hats (test)", "SNAPHAT") {}

    /// @param hatName up to 32 letters, digits, spaces, dot, dash or underscore
    /// @param image a data:image/... URI (webp, png, jpeg or svg+xml), at most 24,000 bytes
    function mint(string calldata hatName, bytes calldata image) external returns (uint256 id) {
        _checkName(bytes(hatName));
        require(image.length > 11 && image.length <= MAX_IMAGE, "image size");
        require(bytes11(image[:11]) == bytes11("data:image/"), "not an image data URI");
        // No per-byte scan of the image (it doubled the gas). A quote inside it can only break the
        // minter's own token metadata, never anyone else's.
        id = ++totalSupply;
        _image[id] = _store(image);
        _name[id] = hatName;
        _mint(msg.sender, id);
        emit HatMinted(id, msg.sender, hatName);
    }

    function hatName(uint256 id) external view returns (string memory) {
        _requireOwned(id);
        return _name[id];
    }

    function imageURI(uint256 id) public view returns (string memory) {
        _requireOwned(id);
        return string(_load(_image[id]));
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        string memory n = bytes(_name[id]).length > 0 ? _name[id] : "Hat";
        bytes memory json = abi.encodePacked(
            '{"name":"SNAPBACK #', Strings.toString(id), ": ", n,
            '","description":"A SNAPBACK hat. Take your social back. A test for Hypersnap, made with The ZAO.",',
            '"image":"', imageURI(id), '",',
            '"attributes":[{"trait_type":"Edition","value":"test"}]}'
        );
        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(json)));
    }

    function _checkName(bytes memory b) private pure {
        require(b.length <= 32, "name too long");
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 c = b[i];
            bool ok = (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9")
                || c == " " || c == "." || c == "-" || c == "_";
            require(ok, "name: letters, digits, space . - _ only");
        }
    }

    // SSTORE2: the data becomes the code of a tiny contract, behind a STOP byte so it can never run.
    function _store(bytes memory data) private returns (address p) {
        bytes memory code = abi.encodePacked(hex"00", data);
        bytes memory init = abi.encodePacked(hex"63", uint32(code.length), hex"80600E6000396000F3", code);
        assembly { p := create(0, add(init, 32), mload(init)) }
        require(p != address(0), "store failed");
    }

    function _load(address p) private view returns (bytes memory out) {
        uint256 size = p.code.length - 1;
        out = new bytes(size);
        assembly { extcodecopy(p, add(out, 32), 1, size) }
    }
}
