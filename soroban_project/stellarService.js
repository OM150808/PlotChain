/**
 * stellarService.js
 * 
 * This file serves as the integration layer connecting a React frontend to the 
 * Stellar Soroban Land Registration smart contract and IPFS.
 * 
 * ============================================================================
 * STELLAR SOROBAN VS ETHEREUM RPC TRANSACTIONS DIFFERENCES (DIALECTICAL COMPARISON)
 * ============================================================================
 * 1. Serialization Format (XDR vs JSON-ABI):
 *    - Ethereum uses standard JSON ABIs and hex-encoded ABI-packed bytes for method calls.
 *    - Stellar Soroban uses External Data Representation (XDR) standard. Every argument
 *      passed to a contract method must be converted to an `ScVal` (Smart Contract Value)
 *      object which compiles down to raw binary XDR.
 * 
 * 2. Two-Step Execution (Simulate then Submit):
 *    - In Ethereum, transactions are estimated for gas, then signed and sent.
 *    - In Soroban, you MUST first "simulate" the transaction with the RPC. The simulation
 *      computes resource usage (CPU instructions, memory, read/write footprints) and 
 *      returns the footprint. The client MUST then construct the final transaction 
 *      including this footprint ledger boundary before signing and submitting.
 * 
 * 3. Footprints and State Isolation:
 *    - Soroban requires declaring the storage footprint (which ledger keys are read/written).
 *      This prevents race conditions and enables parallel transaction execution, whereas
 *      Ethereum operates on a single sequential state transition model.
 * 
 * 4. Authentication (require_auth vs msg.sender):
 *    - Ethereum implicitly uses `msg.sender` derived from the signature.
 *    - Soroban uses explicit authorization (`require_auth()`). The smart contract 
 *      authenticates address arguments passed to functions, requiring their signature 
 *      envelopes to match.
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

// NOTE: To sign transactions on the frontend, you'll need the Freighter Wallet Extension API.
// Typically imported via: import { signTransaction } from "@stellar/freighter-api";
// We mock or interface with Freighter directly below.

// --------------------------------------------------------
// 1. CONFIGURATION
// --------------------------------------------------------
const CONTRACT_ID = 'CC...'; // Replace with your deployed contract ID
const RPC_URL = 'https://soroban-testnet.stellar.org'; // Testnet RPC endpoint
const NETWORK_PASSPHRASE = Networks.TESTNET;

const server = new rpc.Server(RPC_URL);
const landContract = new Contract(CONTRACT_ID);

// Pinata IPFS configurations (Replace with your actual keys/JWT)
const PINATA_JWT = 'YOUR_PINATA_JWT_HERE';

// --------------------------------------------------------
// 2. IPFS UPLOAD UTILITY
// --------------------------------------------------------
/**
 * Uploads metadata or profile files to IPFS via Pinata API.
 * @param {Object} metadataObject - The object data to upload (e.g., land details, user profile)
 * @returns {Promise<string>} The IPFS CID/hash
 */
export async function uploadMetadataToIPFS(metadataObject) {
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
    return data.IpfsHash; // Returns the CID hash
  } catch (error) {
    console.error('IPFS upload error:', error);
    throw error;
  }
}

// --------------------------------------------------------
// 3. TRANSACTION UTILITIES (SIMULATE, SIGN, SUBMIT)
// --------------------------------------------------------
/**
 * Auxiliary helper to simulate, sign via Freighter, and submit a transaction.
 * @param {string} sourceAddress - User address initiating the transaction
 * @param {string} functionName - Contract method name
 * @param {Array<xdr.ScVal>} args - XDR serialized arguments
 */
async function invokeContractMethod(sourceAddress, functionName, args) {
  try {
    // 1. Fetch current transaction fee and account state
    const sourceAccount = await server.getAccount(sourceAddress);
    
    // 2. Build initial transaction envelope
    let tx = new TransactionBuilder(sourceAccount, {
      fee: '100', // Starting base fee (stroops)
      networkPassphrase: NETWORK_PASSPHRASE
    })
      .addOperation(
        landContract.call(functionName, ...args)
      )
      .setTimeout(30)
      .build();

    // 3. Simulate Transaction (Crucial Soroban step to determine resources/footprint)
    const simulation = await server.simulateTransaction(tx);
    
    if (rpc.Api.isSimulationError(simulation)) {
      throw new Error(`Simulation Failed: ${simulation.error}`);
    }

    // 4. Assemble simulation results back into the transaction
    tx = rpc.assembleTransaction(tx, simulation);

    // 5. Sign the transaction using the Freighter Wallet extension
    // Under the hood, Freighter injects a global `window.freighter` or signs via Freighter library
    if (typeof window !== 'undefined' && window.freighter) {
      const signedTxXdr = await window.freighter.signTransaction({
        xdr: tx.toXDR(),
        network: 'TESTNET'
      });
      tx = TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE);
    } else {
      throw new Error("Freighter wallet extension not found.");
    }

    // 6. Submit the signed transaction to the RPC node
    let response = await server.sendTransaction(tx);
    
    if (response.status === 'ERROR') {
      throw new Error(`Submission Error: ${JSON.stringify(response.errorResultXdr)}`);
    }

    // 7. Poll RPC for status updates since transactions are asynchronous
    let txStatus = await server.getTransaction(response.hash);
    while (txStatus.status === 'PENDING') {
      await new Promise(resolve => setTimeout(resolve, 1000));
      txStatus = await server.getTransaction(response.hash);
    }

    if (txStatus.status === 'SUCCESS') {
      // Decode result if necessary
      if (txStatus.resultMetaXdr) {
        console.log('Transaction executed successfully!');
      }
      return txStatus;
    } else {
      throw new Error(`Transaction failed: ${JSON.stringify(txStatus.resultXdr)}`);
    }
  } catch (error) {
    console.error(`Contract invocation error [${functionName}]:`, error);
    throw error;
  }
}

// --------------------------------------------------------
// 4. SMART CONTRACT INVOCATION WRAPPERS
// --------------------------------------------------------

/**
 * Registers a new user profile.
 * Solidity analog: registerUser(userAddress, name, roleCode, ipfsHash)
 */
export async function registerUser(userAddress, name, roleCode, ipfsHash) {
  // Arguments conversion to XDR ScVal types:
  // - Address -> converted using Address.fromString(userAddress)
  // - String -> nativeToScVal(name) or xdr.ScVal.scvString(name)
  // - roleCode (u32) -> nativeToScVal(roleCode, { type: 'u32' })
  const args = [
    nativeToScVal(Address.fromString(userAddress)),
    nativeToScVal(name),
    nativeToScVal(roleCode, { type: 'u32' }),
    nativeToScVal(ipfsHash)
  ];

  return await invokeContractMethod(userAddress, 'register_user', args);
}

/**
 * Adds a new land record (Verified Sellers only).
 * Solidity analog: addLand(sellerAddress, cost, ipfsHash)
 */
export async function addLand(sellerAddress, cost, ipfsHash) {
  // Arguments:
  // - sellerAddress -> Address
  // - cost -> i128 (BigInt or number representation in XDR)
  // - ipfsHash -> String
  const args = [
    nativeToScVal(Address.fromString(sellerAddress)),
    nativeToScVal(cost, { type: 'i128' }),
    nativeToScVal(ipfsHash)
  ];

  const txResponse = await invokeContractMethod(sellerAddress, 'add_land', args);
  
  // Parse the return value from transaction result (returns u32 Land ID)
  if (txResponse && txResponse.resultXdr) {
    const transactionResult = xdr.TransactionResult.fromXDR(txResponse.resultXdr, 'base64');
    const resultVal = transactionResult.result().results()[0].tr().invokeHostFunctionResult().success();
    const landId = scValToNative(resultVal);
    return landId;
  }
  return null;
}

/**
 * Approves the transfer of land to a buyer (Inspector only).
 * Solidity analog: approveLandTransfer(inspectorAddress, landId)
 */
export async function approveLandTransfer(inspectorAddress, landId) {
  // Arguments:
  // - inspectorAddress -> Address
  // - landId -> u32
  const args = [
    nativeToScVal(Address.fromString(inspectorAddress)),
    nativeToScVal(landId, { type: 'u32' })
  ];

  return await invokeContractMethod(inspectorAddress, 'approve_transfer', args);
}

// --------------------------------------------------------
// 5. EVENT LISTENER CONNECTION
// --------------------------------------------------------
/**
 * Polling script to query contract events.
 * Captures transfer events to trigger dynamic UI updates.
 * @param {Function} callback - Callback function called when new event matches
 */
export function listenToTransferEvents(callback) {
  let latestLedger = 0;

  const pollEvents = async () => {
    try {
      // Get the latest ledger height to set pagination boundaries
      if (latestLedger === 0) {
        const latestInfo = await server.getLatestLedger();
        latestLedger = latestInfo.sequence;
      }

      // Query RPC for events matching the contract ID and 'transfer' topic
      const eventResponse = await server.getEvents({
        startLedger: latestLedger,
        filters: [
          {
            type: 'contract',
            contractIds: [CONTRACT_ID],
            topics: [
              [
                // Event topics matching: symbol_short!("transfer")
                nativeToScVal('transfer').toXDR('base64')
              ]
            ]
          }
        ],
        limit: 10
      });

      if (eventResponse.events && eventResponse.events.length > 0) {
        for (const event of eventResponse.events) {
          const parsedTopic = scValToNative(xdr.ScVal.fromXDR(event.topic[0], 'base64'));
          
          if (parsedTopic === 'transfer') {
            // Retrieve details
            const landId = scValToNative(xdr.ScVal.fromXDR(event.topic[1], 'base64'));
            
            // Value payload contains [old_owner, buyer]
            const payload = scValToNative(xdr.ScVal.fromXDR(event.value, 'base64'));
            const [oldOwner, newOwner] = payload;

            callback({
              landId,
              oldOwner,
              newOwner,
              ledger: event.ledger
            });
          }

          // Advance ledger sequence index
          if (event.ledger > latestLedger) {
            latestLedger = event.ledger + 1;
          }
        }
      }
    } catch (error) {
      console.error('Error polling Soroban contract events:', error);
    }

    // Poll every 5 seconds
    setTimeout(pollEvents, 5000);
  };

  // Start polling
  pollEvents();
}
