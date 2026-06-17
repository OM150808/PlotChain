/**
 * src/services/stellarService.js
 * 
 * Integration layer connecting the React frontend to either the Stellar Soroban 
 * Land Registration smart contract or a robust simulated local storage blockchain mock.
 */

import {
  Contract,
  rpc,
  xdr,
  Address,
  TransactionBuilder,
  Networks,
  nativeToScVal,
  scValToNative
} from '@stellar/stellar-sdk';

// Freighter Wallet helper (usually window.freighter)
const getFreighter = () => {
  if (typeof window !== 'undefined' && window.freighter) {
    return window.freighter;
  }
  return null;
};

// State Configurations
const CONTRACT_ID = import.meta.env.VITE_CONTRACT_ID || 'CC3D4XJSWD7PLWRM6E7WGBW5X5UX73Z2YDFLDHS3MNE43J4OQOOKV3S7';
const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE = Networks.TESTNET;

let server;
let landContract;
try {
  server = new rpc.Server(RPC_URL);
  landContract = new Contract(CONTRACT_ID);
} catch (e) {
  console.warn("Stellar SDK Server initialization failed, operating in Mock mode:", e);
}

// Pinata IPFS JWT
const PINATA_JWT = import.meta.env.VITE_PINATA_JWT || '';

// Switch to decide if we use live Stellar Soroban or local mock fallback
export const isLiveMode = () => {
  const freighter = getFreighter();
  return !!freighter && !!server;
};

// --------------------------------------------------------
// MOCK BLOCKCHAIN / LOCAL STORAGE SYSTEM
// --------------------------------------------------------
const getMockStore = () => {
  const data = localStorage.getItem('plotchain_db');
  if (data) return JSON.parse(data);

  // Initial State
  const initial = {
    users: {
      // Pre-register inspector admin
      'GCInspectorAdminWalletAddress1111111111111111111': {
        name: "Gov Inspector Admin",
        contact: "admin@landreg.gov",
        role: 2, // Inspector
        status: 1, // Verified
        ipfsHash: "QmInspectorDocumentationHash"
      }
    },
    lands: {},
    landCounter: 0,
    initialized: true,
    inspector: 'GCInspectorAdminWalletAddress1111111111111111111'
  };
  localStorage.setItem('plotchain_db', JSON.stringify(initial));
  return initial;
};

const saveMockStore = (store) => {
  localStorage.setItem('plotchain_db', JSON.stringify(store));
};

// --------------------------------------------------------
// 1. FREIGHTER WALLET UTILITIES
// --------------------------------------------------------
export async function getConnectedWallet() {
  if (isLiveMode()) {
    try {
      const freighter = getFreighter();
      const isAllowed = await freighter.isAllowed();
      if (!isAllowed) {
        await freighter.setAllowed();
      }
      const address = await freighter.getAddress();
      return address;
    } catch (e) {
      console.error("Freighter wallet error, falling back to mock:", e);
    }
  }
  
  // Mock fallback address
  let mockAddr = localStorage.getItem('plotchain_mock_address');
  if (!mockAddr) {
    mockAddr = 'GCSellerMockWalletAddress' + Math.random().toString(36).substring(2, 10).toUpperCase();
    localStorage.setItem('plotchain_mock_address', mockAddr);
  }
  return mockAddr;
}

// --------------------------------------------------------
// 2. IPFS UPLOAD UTILITY
// --------------------------------------------------------
export async function uploadMetadataToIPFS(metadataObject) {
  if (PINATA_JWT && PINATA_JWT !== 'YourPinataJWTHere') {
    try {
      const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${PINATA_JWT}`
        },
        body: JSON.stringify({
          pinataContent: metadataObject,
          pinataMetadata: {
            name: `LandRegistration_Metadata_${Date.now()}`
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to upload to IPFS: ${response.statusText}`);
      }

      const data = await response.json();
      return data.IpfsHash;
    } catch (error) {
      console.error('IPFS upload error, generating mock hash:', error);
    }
  }
  
  // Mock IPFS CID generator
  return 'Qm' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// --------------------------------------------------------
// 3. SMART CONTRACT METHODS
// --------------------------------------------------------

/**
 * Initializes the contract with an inspector address.
 */
export async function initializeContract(inspectorAddress) {
  if (isLiveMode()) {
    const args = [nativeToScVal(Address.fromString(inspectorAddress))];
    return await invokeContractMethod(inspectorAddress, 'initialize', args);
  }

  const store = getMockStore();
  store.inspector = inspectorAddress;
  store.initialized = true;
  // Make sure inspector is registered
  store.users[inspectorAddress] = {
    name: "Government Inspector",
    contact: "inspector@government.gov",
    role: 2, // Inspector
    status: 1, // Verified
    ipfsHash: "QmInspectorDocumentationHash"
  };
  saveMockStore(store);
  return { status: 'SUCCESS' };
}

/**
 * Registers a new user.
 */
export async function registerUser(userAddress, name, roleCode, ipfsHash) {
  if (isLiveMode()) {
    const args = [
      nativeToScVal(Address.fromString(userAddress)),
      nativeToScVal(name),
      nativeToScVal(roleCode, { type: 'u32' }),
      nativeToScVal(ipfsHash)
    ];
    return await invokeContractMethod(userAddress, 'register_user', args);
  }

  const store = getMockStore();
  store.users[userAddress] = {
    name,
    contact: roleCode === 2 ? "inspector@government.gov" : "user@plotchain.net",
    role: roleCode,
    status: roleCode === 2 ? 1 : 0, // Inspectors auto-verified, Buyers/Sellers start Pending
    ipfsHash
  };
  saveMockStore(store);
  return { status: 'SUCCESS' };
}

/**
 * Verifies or rejects a user profile. (Inspector Only)
 */
export async function verifyUser(inspectorAddress, userAddress, approved) {
  if (isLiveMode()) {
    const args = [
      nativeToScVal(Address.fromString(userAddress)),
      nativeToScVal(approved)
    ];
    return await invokeContractMethod(inspectorAddress, 'verify_user', args);
  }

  const store = getMockStore();
  if (store.users[userAddress]) {
    store.users[userAddress].status = approved ? 1 : 2; // 1 = Verified, 2 = Rejected
    saveMockStore(store);
  }
  return { status: 'SUCCESS' };
}

/**
 * Adds a new land record. (Verified Seller Only)
 */
export async function addLand(sellerAddress, cost, ipfsHash) {
  if (isLiveMode()) {
    const args = [
      nativeToScVal(Address.fromString(sellerAddress)),
      nativeToScVal(cost, { type: 'i128' }),
      nativeToScVal(ipfsHash)
    ];
    const txResponse = await invokeContractMethod(sellerAddress, 'add_land', args);
    
    if (txResponse && txResponse.resultXdr) {
      const transactionResult = xdr.TransactionResult.fromXDR(txResponse.resultXdr, 'base64');
      const resultVal = transactionResult.result().results()[0].tr().invokeHostFunctionResult().success();
      return scValToNative(resultVal);
    }
    return null;
  }

  const store = getMockStore();
  store.landCounter += 1;
  const newId = store.landCounter;
  store.lands[newId] = {
    land_id: newId,
    current_owner: sellerAddress,
    cost: cost,
    ipfs_hash: ipfsHash,
    status: 0, // Available
    pending_buyer: null
  };
  saveMockStore(store);
  return newId;
}

/**
 * Requests land purchase. (Verified Buyer Only)
 */
export async function requestLandPurchase(buyerAddress, landId) {
  if (isLiveMode()) {
    const args = [
      nativeToScVal(Address.fromString(buyerAddress)),
      nativeToScVal(landId, { type: 'u32' })
    ];
    return await invokeContractMethod(buyerAddress, 'request_land_purchase', args);
  }

  const store = getMockStore();
  if (store.lands[landId]) {
    store.lands[landId].status = 1; // PendingApproval
    store.lands[landId].pending_buyer = buyerAddress;
    saveMockStore(store);
  }
  return { status: 'SUCCESS' };
}

/**
 * Approves a land transfer. (Inspector Only)
 */
export async function approveLandTransfer(inspectorAddress, landId) {
  if (isLiveMode()) {
    const args = [
      nativeToScVal(Address.fromString(inspectorAddress)),
      nativeToScVal(landId, { type: 'u32' })
    ];
    return await invokeContractMethod(inspectorAddress, 'approve_transfer', args);
  }

  const store = getMockStore();
  const land = store.lands[landId];
  if (land && land.status === 1) {
    const buyer = land.pending_buyer;
    land.current_owner = buyer;
    land.status = 2; // Sold
    land.pending_buyer = null;
    saveMockStore(store);
  }
  return { status: 'SUCCESS' };
}

/**
 * Helper to fetch a user profile.
 */
export async function getUserProfile(userAddress) {
  if (isLiveMode()) {
    try {
      const tx = new TransactionBuilder(await server.getAccount(userAddress), {
        fee: '100',
        networkPassphrase: NETWORK_PASSPHRASE
      })
      .addOperation(landContract.call('get_user_profile', nativeToScVal(Address.fromString(userAddress))))
      .setTimeout(30)
      .build();
      
      const simulation = await server.simulateTransaction(tx);
      if (simulation.result) {
        return scValToNative(simulation.result.retval);
      }
    } catch (e) {
      console.error("Error calling get_user_profile, using mock:", e);
    }
  }

  const store = getMockStore();
  return store.users[userAddress] || null;
}

/**
 * Helper to get all registered users (useful for Inspector dashboard)
 */
export async function getAllUsers() {
  const store = getMockStore();
  return store.users;
}

/**
 * Helper to fetch a land record.
 */
export async function getLandRecord(landId) {
  if (isLiveMode()) {
    try {
      // Arbitrary wallet address to perform simulation read
      const defaultAddr = await getConnectedWallet();
      const tx = new TransactionBuilder(await server.getAccount(defaultAddr), {
        fee: '100',
        networkPassphrase: NETWORK_PASSPHRASE
      })
      .addOperation(landContract.call('get_land_record', nativeToScVal(landId, { type: 'u32' })))
      .setTimeout(30)
      .build();

      const simulation = await server.simulateTransaction(tx);
      if (simulation.result) {
        return scValToNative(simulation.result.retval);
      }
    } catch (e) {
      console.error("Error calling get_land_record, using mock:", e);
    }
  }

  const store = getMockStore();
  return store.lands[landId] || null;
}

/**
 * Helper to get all land records.
 */
export async function getAllLands() {
  const store = getMockStore();
  return Object.values(store.lands);
}

// --------------------------------------------------------
// CONTRACT INVOCATION HELPER
// --------------------------------------------------------
async function invokeContractMethod(sourceAddress, functionName, args) {
  const freighter = getFreighter();
  if (!freighter) throw new Error("Freighter wallet not found.");

  const sourceAccount = await server.getAccount(sourceAddress);
  let tx = new TransactionBuilder(sourceAccount, {
    fee: '100',
    networkPassphrase: NETWORK_PASSPHRASE
  })
    .addOperation(landContract.call(functionName, ...args))
    .setTimeout(30)
    .build();

  const simulation = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(simulation)) {
    throw new Error(`Simulation Failed: ${simulation.error}`);
  }

  tx = rpc.assembleTransaction(tx, simulation);
  
  const signedTxXdr = await freighter.signTransaction({
    xdr: tx.toXDR(),
    network: 'TESTNET'
  });
  
  tx = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);
  let response = await server.sendTransaction(tx);
  
  if (response.status === 'ERROR') {
    throw new Error(`Submission Error: ${JSON.stringify(response.errorResultXdr)}`);
  }

  let txStatus = await server.getTransaction(response.hash);
  while (txStatus.status === 'PENDING') {
    await new Promise(resolve => setTimeout(resolve, 1000));
    txStatus = await server.getTransaction(response.hash);
  }

  if (txStatus.status === 'SUCCESS') {
    return txStatus;
  } else {
    throw new Error(`Transaction failed: ${JSON.stringify(txStatus.resultXdr)}`);
  }
}
